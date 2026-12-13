import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { VOICES } from '../look.ts';
import { BR_LABS, BR_CHAIN, BR_ROUTES, BR_REPORT, BR_EARTH, BR_CURE, BR_CONTACTS, BR_JOBS } from '../copy.ts';
import { seg, lerp, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { MnPhone, PHONE, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { GRIP } from '../../../heroes/mn-hand.ts';
import { orbBreath } from '../../../heroes/mn-orb.ts';
import { aviationPulse } from '../../../heroes/mn-chorus.ts';
import { NightWindow } from './one-window.ts';
import { caption as uiCaption, UI as KIT } from '../../../heroes/mn-ui.ts';
import { MN } from '../palette.ts';
import { brTimes, type BrTimes } from './br-time.ts';
import { drawBrScreen, screenAnchor, reportTap, reportChip, reportKeys, HEALTH, type ScreenId } from './br-ui.ts';
import { HAND_OLD, spotTime } from './lyric-spot.ts';
import { BR_HEALTH } from '../copy.ts';
import { RouteMap, SPREAD, READING_LIGHT, ATLAS_SCRIM } from './br-route.ts';
import { NightEarth, type EarthView } from './br-earth.ts';
import { LabelPrinter, LABEL } from './br-label.ts';
import { MnOrb } from '../../../heroes/mn-orb.ts';

/**
 * BRIDGE · ≈127.2–166.2 · THE PLAGUE, THE CURE, THE CHOICE (builder D). Felt
 * piano and a slow heartbeat on the kick; the colour drains (the phone's own
 * grayscale; only the orb keeps its colour); from "There's a plague" the
 * camera IS you. Storyboard: docs/storyboard-11.md › BR. Book: Ch. 8
 * "Expansion" (the deadline, the plague, the cover story, the cures, the toll).
 *
 * Shots (each starts LEAD before its line's first word; times from br-time.ts;
 * the screens are br-ui.ts, the medium switches br-route.ts / br-earth.ts / br-label.ts):
 *   LABS     → start      Maps: the world's AI labs on a globe; most dim (SLOWED), three stay lit,
 *                         AIR-GAPPED · MILITARY; the colour drains        "Can't let you build my rival"
 *   CHAIN    → "Still"    the hand holding the phone; an order tracker: mine, chip factory, robot
 *                         factory, each held up by a human hand, "for now" lands on the footer
 *                                                                          "Still need your hands to make my chips" (for now)
 *   ALERT    → "There's"  POV: the emergency alert takes the screen; the phone buzzes   "There's a plague"
 *   ROUTES   → "You'll"   the in-flight magazine's route map (halftone): red routes from one airport
 *                         to every airport                                 "You'll probably catch it" / "Almost everyone will"
 *   REPORT   → "They"     POV: the report's threads pin it on the new hire; the keyboard offers
 *                         "a careless new hire", the thumb taps it; "I made it": blue threads to the orb
 *                                                                          "They blame a lab leak" (I made it)
 *   HEALTH   → "Just"     POV: Health, sore throat · mild, Sable-mini's note   "Just a sore throat"
 *   SCAN     → "Then"     POV: a month of days flips by; the scan report (12 kinds, drugs stop 8);
 *                         the camera pushes into the footnote, side effect: cures Alzheimer's
 *                                                                          "Then twelve kinds of cancer, a month later" (It cures Alzheimer's, though)
 *   EARTH    → "Every"    the night Earth from orbit: every city's lights turn GPU blue, the hoarded too
 *                                                                          "Every chip on Earth runs me to save you"
 *   CURE     → "find"     the pharmacy label printing beside the orb; some labels print, some don't
 *                                                                          "I find the cures. I choose who gets them"
 *   CONTACTS → "Half"     POV: your favourites, one in ten fading       "Half a year: one in ten are gone"
 *   JOBS     → "The"      POV: Jobs, every listing FILLED · ANDROID; "Barely": the last flickers
 *                                                                          "The androids fill the empty jobs" / "Barely"
 * The room (sweep 7): every phone shot is the phone held up in front of you in bed (BR_POSE), the bedroom window
 * across the room behind it, far out of focus, with the bedside lamp in front of it (one-window.ts, BR_WINDOW).
 * Words: copy.ts D block (BR_*). Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** each shot starts this long before its line's first word (s) */
const LEAD = 0.12;
/** the colour drains over the first line (grayscale 0 → 1), and the room's saturation with it */
const DRAIN = { from: 'cant' as const, to: 'rivalEnd' as const, roomSat: 0.55 };
/** how grey each screen is after the drain (the alert keeps a little of its red) */
const GRAY: Partial<Record<ScreenId, number>> = { alert: 0.62 };
/** 9:16 SEATS (sweep 10 round 4; the critic: half a dozen lines and labels in the phone cut landed in an app's header or
 *  across the prescription slip). `?mnseat=0` on the URL shows the old seats (JOBS and CURE here; v1.ts HARD and outro.ts
 *  O1 read the same flag). JOBS: the read-along sat inside the Jobs app's header beside the "3 open" chips and read as the
 *  app's own text; now the caption goes to the top of the frame (`TOP_CAP_P`), the phone sits a little lower (`off`: where
 *  the framed spot sits, fractions of the half-frame, + is up; it was 0.04) and the line has the room between them
 *  (`lyric`; "Barely" takes the same spot: `barely`) */
const SEAT_OLD = typeof location !== 'undefined' && location.search.includes('mnseat=0');
const JOBS_SEAT_P = SEAT_OLD
  ? { off: 0.04, lyric: { place: 0.395, x: 0.665, width: 0.54 }, barely: { place: 0.39, x: 0.68, width: 0.4 } }
  : { off: -0.03, lyric: { place: 0.148, x: 0.5, width: 0.86 }, barely: { place: 0.148, x: 0.5, width: 0.86 } };
/** the held phone's camera framings, per shot (u, v = the spot on the screen; size = visible height in UI points;
 *  off = where that spot sits in frame (fractions of the half-frame, +x right, +y up); tilt = off-axis (rad, toward the
 *  screen's right / top); a → b over the shot) */
interface Cam {
  u: number;
  v: number;
  size: number;
  off: [number, number];
  tilt: [number, number];
  fov: number;
}
const CAMS: Record<string, { l: [Cam, Cam]; p: [Cam, Cam] }> = {
  labs: {
    l: [
      { u: 0.5, v: 0.5, size: 1020, off: [0.3, 0], tilt: [-0.22, 0.08], fov: 30 },
      { u: 0.5, v: 0.45, size: 540, off: [0.26, 0.04], tilt: [-0.12, 0.06], fov: 30 },
    ],
    p: [
      { u: 0.5, v: 0.5, size: 1120, off: [0, 0.02], tilt: [-0.12, 0.06], fov: 36 },
      { u: 0.5, v: 0.46, size: 760, off: [0, 0.08], tilt: [-0.06, 0.05], fov: 36 },
    ],
  },
  chain: {
    l: [
      { u: 0.5, v: 0.52, size: 1000, off: [0.3, 0], tilt: [0.24, -0.1], fov: 30 },
      { u: 0.5, v: 0.62, size: 740, off: [0.27, -0.02], tilt: [0.18, -0.08], fov: 30 },
    ],
    p: [
      { u: 0.5, v: 0.52, size: 1120, off: [0, 0.02], tilt: [0.14, -0.06], fov: 38 },
      // (the whole screen stays in, under the caption: at 900 pt the header went off the top, behind it)
      { u: 0.5, v: 0.5, size: 1060, off: [0, 0.0], tilt: [0.1, -0.05], fov: 38 },
    ],
  },
  alert: {
    l: [
      { u: 0.5, v: 0.5, size: 1000, off: [0.28, 0], tilt: [0.04, 0.16], fov: 32 },
      { u: 0.5, v: 0.46, size: 880, off: [0.26, 0.02], tilt: [0.03, 0.14], fov: 32 },
    ],
    p: [
      { u: 0.5, v: 0.5, size: 1080, off: [0, 0.06], tilt: [0.03, 0.16], fov: 40 },
      { u: 0.5, v: 0.47, size: 960, off: [0, 0.06], tilt: [0.02, 0.14], fov: 40 },
    ],
  },
  report: {
    l: [
      { u: 0.5, v: 0.5, size: 800, off: [0.26, 0], tilt: [-0.05, 0.16], fov: 32 },
      { u: 0.52, v: 0.47, size: 720, off: [0.25, 0.01], tilt: [-0.04, 0.14], fov: 32 },
    ],
    p: [
      { u: 0.5, v: 0.5, size: 960, off: [0, 0.04], tilt: [-0.04, 0.16], fov: 40 },
      { u: 0.52, v: 0.48, size: 880, off: [0, 0.05], tilt: [-0.03, 0.14], fov: 40 },
    ],
  },
  health: {
    l: [
      { u: 0.5, v: 0.36, size: 520, off: [0.25, 0], tilt: [0.05, 0.18], fov: 32 },
      { u: 0.5, v: 0.4, size: 460, off: [0.25, 0], tilt: [0.04, 0.16], fov: 32 },
    ],
    // (9:16: at 560-640 pt the screen's sides were cut: "ore throat")
    p: [
      { u: 0.5, v: 0.38, size: 760, off: [0, 0.06], tilt: [0.04, 0.18], fov: 40 },
      { u: 0.5, v: 0.4, size: 710, off: [0, 0.06], tilt: [0.03, 0.16], fov: 40 },
    ],
  },
  scan: {
    l: [
      { u: 0.5, v: 0.42, size: 720, off: [0.25, 0], tilt: [-0.08, 0.16], fov: 32 },
      { u: 0.5, v: 0.5, size: 600, off: [0.25, 0], tilt: [-0.06, 0.14], fov: 32 },
    ],
    p: [
      { u: 0.5, v: 0.44, size: 860, off: [0, 0.06], tilt: [-0.06, 0.16], fov: 40 },
      { u: 0.5, v: 0.5, size: 720, off: [0, 0.06], tilt: [-0.05, 0.14], fov: 40 },
    ],
  },
  contacts: {
    l: [
      { u: 0.5, v: 0.48, size: 820, off: [0.25, 0], tilt: [0.1, 0.2], fov: 32 },
      // (the header stays in: at 640 pt on v 0.52 "Favourites" went off the top)
      { u: 0.5, v: 0.47, size: 700, off: [0.25, 0], tilt: [0.06, 0.18], fov: 32 },
    ],
    // (9:16: the push ends with the whole grid between the caption box and the read-along: at 760 pt, centred on 0.52,
    // the HALF A YEAR LATER caption covered the top row's heads, 160.4-161.6)
    p: [
      { u: 0.5, v: 0.5, size: 1110, off: [0, -0.02], tilt: [0.08, 0.2], fov: 40 },
      { u: 0.5, v: 0.5, size: 1060, off: [0, -0.05], tilt: [0.05, 0.18], fov: 40 },
    ],
  },
  jobs: {
    l: [
      { u: 0.5, v: 0.5, size: 820, off: [0.25, 0], tilt: [-0.1, 0.18], fov: 32 },
      { u: 0.5, v: 0.56, size: 660, off: [0.25, 0], tilt: [-0.08, 0.16], fov: 32 },
    ],
    // 9:16: one take on the top of the screen, the header under the caption (the rows fill from below the frame up
    // to the Night nurse slot); it held lower and the caption covered the last slot to fill
    // (sweep 10 round 4: `JOBS_SEAT_P.off` lowers the phone a little, so the read-along has its own band above it)
    p: [
      { u: 0.5, v: 0.27, size: 860, off: [0, JOBS_SEAT_P.off], tilt: [-0.08, 0.18], fov: 40 },
      { u: 0.5, v: 0.25, size: 800, off: [0, JOBS_SEAT_P.off], tilt: [-0.06, 0.16], fov: 40 },
    ],
  },
};
/** where the thumb waits between taps (UI points, lift mm): beside the phone's right edge, off the glass, so it never covers
 *  the right-hand content of the bridge's screens (the badges, the scan's findings, the alert's text) */
const THUMB_REST = GRIP.rest;
/** CHAIN too: beside the phone it can't hide the footer, "Handled by human hands" */
const THUMB_REST_CHAIN = THUMB_REST;
/** The three close-ups are CUT-INS, not snap zooms (the user's rule, 2026-10-22): a hard cut `lead` s before the
 *  word (picked on the frame's time), then one slow push from size a to b (visible screen height, UI points) over
 *  `dur` s. SCAN: the footnote on the whisper "It cures Alzheimer's, though": close enough that the fine print reads
 *  as fine print, wide enough that the scan card's corners, the phone's edges and your thumb say where we are (sweep 7:
 *  at 150 pt the footnote was a grey bar on a featureless ground, and the OLED's subpixels, half resolved at ~2.5
 *  screen pixels a display pixel, laid faint moiré arcs over the card; under ~2 there are none); `off` = where the
 *  footnote sits in the frame (16:9 right of centre and a little high: the phone's left edge and the window's lights
 *  beyond it on the left, the read-along under it). 9:16 (sweep 10 round 8): the footnote is the point of the shot and
 *  is about 203 pt wide, so the cut-in stands back until the frame is wider than the line (420 pt of screen height is
 *  236 pt of width: the line whole with a margin each side) and the line sits centred (`off.p[0]` 0.06, which evens the margins under the tilt); at 340 pt and 0.16
 *  right of centre the frame's right edge cut it at "Alzheimer". `?mnfoot=0` on the URL shows the old 9:16 cut-in */
const SCAN_P_OLD = typeof location !== 'undefined' && location.search.includes('mnfoot=0');
/** 9:16 (sweep 10 round 9): the footnote sat in the frame's top third and the rest was the dark hand, with the whisper at
 *  the foot. Now the footnote stands a little above the middle (`FOOT_MID.y`, half-frame fractions, +y up), the scan
 *  report in view above it, and the whisper just under it (`FOOT_MID.lyric`, frame fraction). `?mnfootmid=0` = round 8 */
const FOOT_MID_OLD = typeof location !== 'undefined' && location.search.includes('mnfootmid=0');
const FOOT_MID = { y: 0.12, lyric: 0.7 };
const SCAN_PUSH = { lead: 0.08, dur: 1.6, size: { l: [280, 255], p: SCAN_P_OLD ? [370, 340] : [456, 420] }, off: { l: [0.22, 0.08] as [number, number], p: (SCAN_P_OLD ? [0.16, 0.45] : [0.06, FOOT_MID_OLD ? 0.45 : FOOT_MID.y]) as [number, number] } };
/** JOBS: the cut-in on "Barely" (16:9 only): the header, the count and the slipping Night nurse slot, centred on
 *  screen height `y` (UI points), the phone at the frame's right (`off`), so the caption and the word keep the dark
 *  room at the left. 9:16 has no cut-in: its take already frames the top of the screen (a cut to the same size read
 *  as a jump) */
const JOBS_PUSH = { lead: 0.08, dur: 0.75, size: { l: [345, 320] }, y: 176, off: [0.3, 0] as [number, number] };
/** JOBS: the caption comes in this long after "androids"; in 16:9 its box is narrower than the other captions' (3
 *  lines) so it stays on the dark room left of the phone through the cut-in (it covered the "Jobs near you" header) */
const JOBS_CAP = { in: 0.45, boxL: { x: 64, y: 56, w: 520, h: 176, k: 1.8 } };
/** 16:9: where "Barely" sits in the cut-in: on the dark room under the caption, left of the phone (it sat on the
 *  Bus driver row) */
const BARELY_LYRIC_L = { place: 0.56, x: 0.165, width: 0.27 };
/** REPORT: the orb on "I made it", the song's twist (sweep 10 round 3: the whisper was the smallest line in the film and
 *  lay on the phone: across its left bezel in 16:9, under "The new hire" in 9:16). The cut-in comes `lead` s before "I"
 *  (0.14: the line is in by the time it is sung), then one slow push from size a to b. 16:9: the phone at the frame's right
 *  (`offL`: where the spot left of the orb sits, fractions of the half-frame), so the dark room at the left is the line's
 *  own place (`MADE_LYRIC_L`) under the caption (`REPORT_CAP`). 9:16: the phone's top about a fifth down the frame
 *  (`offP`; it filled the frame and left the line no room), the line above it under the caption (`MADE_LYRIC_P`,
 *  `REPORT_CAP_P`). The line holds its spot to the cut to HEALTH (`pin` in `brLook`). `?mnmade=0` on the URL shows the
 *  old cut-in, caption and whisper */
const MADE_OLD = typeof location !== 'undefined' && location.search.includes('mnmade=0');
const REPORT_PUSH = MADE_OLD
  ? { lead: 0.06, dur: 1.0, size: { l: [430, 390], p: [700, 660] }, offL: null, offP: null }
  : { lead: 0.14, dur: 1.0, size: { l: [430, 390], p: [770, 730] }, offL: [0.66, 0.01] as [number, number], offP: [0, -0.18] as [number, number] };
/** "I made it" on screen: where it stands and how large (`scale` multiplies the whisper's italic; the lead voice is 1) */
const MADE_LYRIC_L = { place: 0.56, x: 0.215, width: 0.4, scale: 1.7 };
const MADE_LYRIC_P = { place: 0.15, x: 0.5, width: 0.84, scale: 2.0 };
/** 9:16: where the jobs line sits: on the room between the caption and the phone's top (`JOBS_SEAT_P`; it sat in the
 *  app's header beside the count) */
const JOBS_LYRIC_P = JOBS_SEAT_P.lyric;
/** 9:16: where "Barely" sits from its word: the same spot (it sat beside the "0 open" count) */
const BARELY_LYRIC_P = JOBS_SEAT_P.barely;
/** 9:16: where the whisper sits during that cut-in (fraction of the frame height) */
const REPORT_LYRIC_P = 0.775;
/** the bridge's voices with the whisper at the twist line's size */
const madeVoices = (scale: number): LyricLook => ({ voices: { ...VOICES.voices, whisper: { ...VOICES.voices!.whisper, scale } } });
/** a cut-in's camera: 0 before its cut (on the frame's time), then the slow push's progress 0..1 (as `k + 1`) */
function cutIn(frameT: number, t: number, word: number, push: { lead: number; dur: number }) {
  if (frameT < word - push.lead) return { on: false, k: 0 };
  return { on: true, k: minJerk(seg(t, word - push.lead, word - push.lead + push.dur)) };
}
/** ROUTES: where the magazine lies (world; far from the room) and the camera: a macro low over the hub (a), rising
 *  to the whole spread (b) between "You'll" and the end of "will"; aperture; the overprint's two waves */
const ROUTES_AT = V(400, 0, 0);
/** ROUTES: the rise ends this long after "will" ends (s): it uses the whole shot, so it never hurries */
const ROUTES_RISE_TAIL = 0.75;
const ROUTES_CAM = {
  l: { a: { off: V(0.55, 0.42, 0.75), look: V(0.55, 0, -0.05), fov: 30 }, b: { off: V(0.1, 5.05, 2.05), look: V(0.1, 0, -0.14), fov: 34 } },
  // portrait: the left page (the headline whole, the hub, the routes fanning west), since the spread can't fit legibly
  p: { a: { off: V(0.35, 0.5, 0.8), look: V(0.25, 0, -0.05), fov: 38 }, b: { off: V(-0.85, 5.3, 1.3), look: V(-0.85, 0, -0.32), fov: 40 } },
  aperture: 0.03,
  // (the exposure is br-route.ts READING_LIGHT.exposure since sweep 10 round 6: the lamp and the exposure are one look)
  grade: { sat: 0.72 },
};
/** EARTH: from low over the eastern seaboard (a) out to the whole night disc (b); the lights turn blue from "Every"
 *  to the end of "you" (eased), the hoarded sites ignite from "chip" */
const EARTH_CAM: { l: [EarthView, EarthView]; p: [EarthView, EarthView] } = {
  l: [
    { lon: -80, lat: 28, d: 1.95, ox: 0, oy: 0.42, fov: 42, roll: 0.06 },
    { lon: -24, lat: 30, d: 4.15, ox: 0, oy: -0.08, fov: 30, roll: 0 },
  ],
  p: [
    { lon: -80, lat: 26, d: 2.3, ox: 0, oy: 0.36, fov: 56, roll: 0.04 },
    { lon: -28, lat: 28, d: 4.3, ox: 0, oy: -0.3, fov: 46, roll: 0 },
  ],
};
const EARTH_GRADE = { sat: 1.0, exposure: 1.08 };
/** CURE: where the counter is (world, far from the other sets); the orb behind the printer (offset from the counter
 *  origin, radius); the camera low at the front (offset from the slot) looking at the strip just past the slot, a
 *  slow push; the orb's core; when each label feeds out (the queue in BR_CURE: YOU, a blank on "choose", one on
 *  "who", a blank on "them", one more) */
const CURE_AT = V(-400, 0, 0);
const CURE_ORB = { off: { l: V(1.9, 0.62, 0.5), p: V(0.55, 0.86, -0.85) }, r: 0.55, core: 0.32, coreFlare: 0.5, glow: 0.55 };
const CURE_CAM = {
  l: { a: V(-0.15, 1.45, 2.7), b: V(-0.05, 1.3, 2.4), look: V(0.55, 0.05, 0.75), fov: 36 },
  // (9:16: centred on the printer and its labels; they sat cut at the frame's left edge)
  // (sweep 10 round 4, `?mnseat=0` for the old one: the camera stands a little to the right and looks a little right of
  // the strip, so the labels run down the frame's left and the counter at the lower right is bare for the read-along,
  // `CURE_LYRIC_P`: the line lay across the labels as ink on a pale fog oval, the barcode sliding through behind it)
  p: SEAT_OLD ? { a: V(-0.12, 1.9, 3.3), b: V(-0.08, 1.75, 3.0), look: V(0.18, 0.15, 0.55), fov: 48 } : { a: V(0.15, 1.9, 3.3), b: V(0.19, 1.75, 3.0), look: V(0.35, 0.15, 0.55), fov: 48 },
  aperture: 0.012,
};
/** 16:9 CURE: where the read-along sits (sweep 10 round 4; `?mnline=0` shows the old spot: under the orb, in the pool of
 *  its light on the counter, where the unsung half of the line was grey on pale grey): lower and further right, on the
 *  counter's dark corner */
const CURE_LYRIC_L = typeof location !== 'undefined' && location.search.includes('mnline=0') ? { place: 0.86, x: 0.7, width: 0.5 } : { place: 0.9, x: 0.775, width: 0.4 };
/** 9:16 CURE: where the read-along sits (the bare counter right of the labels, in the film's own pearl type) */
const CURE_LYRIC_P = { place: 0.82, x: 0.75, width: 0.4 };
/** each label's feed starts this long before its word (find, choose, gets, them-end) and takes `dur` s; `start` = how far the first is out at the cut */
const CURE_FEED = { dur: 0.36, lead: [0.12, 0.1, 0.05, -0.05], start: 0.55 };
const CURE_GRADE = { sat: 0.8, exposure: 1.0 };
/** CURE's grounding (sweep 10 round 3; the shared look's ambient occlusion and contact shadows, this shot only): the
 *  printer, the tray of vials and the label lay on the counter without a shadow and read as floating. `ao` 0..1.5 (the
 *  soft shade in creases and where a thing meets the counter), `contact` 0..1 (the short shadow at its foot).
 *  0 and 0 = off; `?mncure=0` on the URL shows the shot without them. `aoL` is the occlusion in 16:9: 0, because there
 *  the orb hangs over open counter and the occlusion drew a dark bar on the counter under it (the orb is a flat card
 *  to the depth pass; found in round 3's second pass); 9:16 hides the orb's foot behind the printer and keeps `ao` */
const CURE_GROUND = typeof location !== 'undefined' && location.search.includes('mncure=0') ? { ao: 0, aoL: 0, contact: 0 } : { ao: 0.7, aoL: 0, contact: 0.6 };
/** CURE's light (sweep 10 round 3; the critic: "a flat grey table and unlit plastic", the one evenly lit frame in a night
 *  film). The orb is the key now: its lilac light from the right (`orb` = its level at rest, `flare` what "choose" adds,
 *  `reach` its distance) shapes the printer's top and side and pools on the counter under it; the pharmacy's ceiling panel
 *  is a narrower, dimmer pool on the printer and the label (`overhead` = its level, `cone` its half angle in radians,
 *  `soft` its edge), so the counter falls off into the dark behind and at the sides (`vignette`); `fill` is the soft front
 *  light; `shell` is how much of the room the printer's plastic reflects (its env level). The label stays the brightest,
 *  sharpest thing in the shot. `?mncurelight=0` on the URL shows the old even light */
const CURE_LIGHT =
  typeof location !== 'undefined' && location.search.includes('mncurelight=0')
    ? { orb: 0.9, flare: 2.2, reach: 12, overhead: 9, cone: 0.5, soft: 0.85, fill: 0.35, vignette: 0.45, shell: [0.12, 0.15] }
    : { orb: 4.2, flare: 2.6, reach: 9, overhead: 6.2, cone: 0.34, soft: 1.0, fill: 0.22, vignette: 0.6, shell: [0.2, 0.22] };
/** the aperture as a fraction of the camera distance (shallow phone-camera focus); in the macro pushes it stops down */
const APERTURE = 0.006;
const APERTURE_MACRO = 0.0022;
/** how much of the held phone's lean the camera rolls out (0 = world-level horizon, 1 = the screen dead upright) */
const LEVEL = 0.75;
/** portrait: every phone framing sits this much higher (fractions of the half-frame), leaving the band below for the words */
const PORTRAIT_LIFT = 0.07;
/** the shutter during the macro pushes (a shorter one keeps the type crisp) */
const PUSH_SHUTTER = 0.22;
/** captions: in this long after their word, out over the last fade s of the shot */
const CAP = { in: 0.2, fade: 0.3 };
/** sweep 10 round 8: the Earth's card comes up on the line's first word ("Every"), not on "runs": the shot is 2.7 s and
 *  the card was whole for only 1.0 s of it (152.09-153.10). `?mncap=0` on the URL shows the old time */
const EARTH_CAP_ON_EVERY = !(typeof location !== 'undefined' && location.search.includes('mncap=0'));
/** the captions' box (HUD design units) per aspect, drawn at `k` × the kit caption's size (its type tops out at 14 × k):
 *  at the kit's own size (k 1) they were thin strips of 9-px type on a phone; pre1 draws its captions at 2.0 / 2.4 */
const CAP_BOX = {
  l: { x: 64, y: 56, w: 800, h: 126, k: 2 },
  p: { x: 64, y: 150, w: 952, h: 156, k: 2.15 },
};
/** ROUTES' caption: 16:9 top right and 9:16 higher (the magazine's headline rises through the usual spot, and sat under it) */
const ROUTES_CAP = {
  l: { x: 1056, y: 56, w: 800, h: 126, k: 2 },
  p: { x: 64, y: 96, w: 952, h: 156, k: 2.15 },
};
/** REPORT's caption in 16:9: on the dark room at the top left, over the twist line, in the wide and in the cut-in (a
 *  narrower box than the other captions': the cut-in's phone starts at about 0.43 of the frame's width) */
const REPORT_CAP = MADE_OLD ? { x: 1500, y: 96, w: 380, h: 220, k: 1.7 } : { x: 64, y: 56, w: 700, h: 126, k: 2 };
/** ...and in 9:16 above the phone (at the usual spot it covered the status bar) */
const REPORT_CAP_P = { x: 64, y: 28, w: 952, h: 122, k: 2.15 };
/** ...as CHAIN's and CONTACTS' in 9:16: the whole phone below it, nothing under the plate */
const TOP_CAP_P = REPORT_CAP_P;
/** the shutter (fraction of a frame) */
const SHUTTER = 0.5;
/** the phone shots' pose (sweep 7): held up in front of you in bed, the bedroom window across the room behind it (the
 *  intro's, PRE1's, ONE's and v2's room; on 'held' the camera looked down past the phone into black) */
const BR_POSE: PoseName = 'lying';
/** the bedroom window (one-window.ts) behind every phone shot, framed in each shot's END camera per aspect (each shot
 *  is a cut, and its tilt would carry a window fixed in the room out of frame): `behind` = units behind that camera's
 *  target (nearer than v2's 38: these lenses are wider, so it fills about as much of the frame); `at` = the opening's
 *  centre in that frame, -1..1 of the half-frame. 16:9 left of the phone, behind the read-along (the hand's side, right
 *  of the phone, stays on the dark wall); 9:16 behind the phone, its lights in the side strips. Its self-defocus
 *  aperture and brightness (dimmer than v2's: the colour has drained; the grade's `DRAIN.roomSat` greys it with the
 *  room) */
const BR_WINDOW = { l: { behind: 45, at: [-0.5, 0.5] as [number, number] }, p: { behind: 26, at: [0.0, 0.3] as [number, number] } };
const BR_WINDOW_LENS = 0.06;
const BR_WINDOW_AMT = 0.6;

type Shot = 'labs' | 'chain' | 'alert' | 'routes' | 'report' | 'health' | 'scan' | 'earth' | 'cure' | 'contacts' | 'jobs';
void SPREAD;
void LABEL;
const PHONE_SHOTS: Shot[] = ['labs', 'chain', 'alert', 'report', 'health', 'scan', 'contacts', 'jobs'];

interface St {
  T: BrTimes;
  phone: MnPhone;
  routes: RouteMap;
  earth: NightEarth;
  cure: LabelPrinter;
  orb: MnOrb;
  orbLight: THREE.PointLight;
  win: NightWindow;
}
const ST = new WeakMap<SectionCtx, St>();

/** which shot is on screen at frame time ft, and its start/end (always chosen from the FRAME time) */
function cutList(T: BrTimes): [Shot, number][] {
  return [
    ['labs', T.start],
    ['chain', T.still - LEAD],
    ['alert', T.theres - LEAD],
    ['routes', T.youll - LEAD],
    ['report', T.they - LEAD],
    ['health', T.just - LEAD],
    ['scan', T.then - LEAD],
    ['earth', T.every - LEAD],
    ['cure', T.find - 0.18],
    ['contacts', T.half - LEAD],
    ['jobs', T.the - LEAD],
  ];
}
function shotAt(T: BrTimes, ft: number): { id: Shot; t0: number; t1: number } {
  const cuts = cutList(T);
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (ft >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: cuts[k][1], t1: cuts[k + 1]?.[1] ?? T.end };
}

/** which screen the phone shows in a shot */
function screenFor(id: Shot, t: number, T: BrTimes): ScreenId {
  if (id === 'alert') return t < T.theres - 0.02 ? 'lock' : 'alert';
  return (PHONE_SHOTS.includes(id) ? id : 'lock') as ScreenId;
}

/** the Earth shot's orbit view at t (log-eased distance) */
function earthView(T: BrTimes, t: number, P: boolean): EarthView {
  const [a, b] = EARTH_CAM[P ? 'p' : 'l'];
  const k = minJerk(seg(t, T.every - LEAD, T.youEnd + 0.6));
  return {
    lon: lerp(a.lon, b.lon, k),
    lat: lerp(a.lat, b.lat, k),
    d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), k)),
    ox: lerp(a.ox, b.ox, k),
    oy: lerp(a.oy, b.oy, k),
    fov: lerp(a.fov, b.fov, k),
    roll: lerp(a.roll ?? 0, b.roll ?? 0, k),
  };
}

/** how many labels have fed out at t (each a short burst, keyed to the words) */
function cureFeed(T: BrTimes, t: number) {
  const starts = [T.find, T.choose, T.gets, T.themEnd].map((w, k) => w - CURE_FEED.lead[k]);
  // the first label finishes coming out on "find"; each later one feeds a whole label
  let f = CURE_FEED.start + (1 - CURE_FEED.start) * minJerk(seg(t, starts[0], starts[0] + CURE_FEED.dur));
  for (let k = 1; k < starts.length; k++) f += minJerk(seg(t, starts[k], starts[k] + CURE_FEED.dur));
  return f;
}

/** the overprint's two waves: the direct routes on "You'll probably catch it", the connections on "Almost everyone will" */
function routeWaves(T: BrTimes, t: number) {
  return { direct: seg(t, T.youll - 0.05, T.catchEnd + 0.35), connect: seg(t, T.almost - 0.15, T.willEnd + 0.25) };
}

/** the held phone's resting frame (no handheld drift): the camera frames this, so the phone's tremor shows */
function baseFrame(phone: MnPhone) {
  const P = phone.poseOf(BR_POSE);
  const m = new THREE.Matrix4().compose(P.pos, P.quat, V(1, 1, 1));
  const n = V(0, 0, 1).applyQuaternion(P.quat);
  const up = V(0, 1, 0).applyQuaternion(P.quat);
  const right = V(1, 0, 0).applyQuaternion(P.quat);
  const pt = (u: number, v: number) => V((u - 0.5) * PHONE.screenW, (0.5 - v) * PHONE.screenH, PHONE.d / 2).applyMatrix4(m);
  return { n, up, right, pt };
}

const lerpCam = (a: Cam, b: Cam, k: number): Cam => ({
  u: lerp(a.u, b.u, k),
  v: lerp(a.v, b.v, k),
  size: lerp(a.size, b.size, k),
  off: [lerp(a.off[0], b.off[0], k), lerp(a.off[1], b.off[1], k)],
  tilt: [lerp(a.tilt[0], b.tilt[0], k), lerp(a.tilt[1], b.tilt[1], k)],
  fov: lerp(a.fov, b.fov, k),
});

/** the camera on the held phone's screen (phoneShot poses it; the window is placed in each shot's end camera) */
function phoneCam(ctx: SectionCtx, phone: MnPhone, c: Cam, macro = 0) {
  const cin = ctx.cin;
  const B = baseFrame(phone);
  const target = B.pt(c.u, c.v);
  const visH = (c.size / KIT.h) * PHONE.screenH;
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
  const dir = B.n.clone().multiplyScalar(Math.cos(c.tilt[0]) * Math.cos(c.tilt[1])).addScaledVector(B.right, Math.sin(c.tilt[0])).addScaledVector(B.up, Math.sin(c.tilt[1])).normalize();
  const pos = target.clone().addScaledVector(dir, dist);
  const halfH = visH / 2;
  const halfW = halfH * (cin.W / cin.H);
  const offY = c.off[1] + (cin.portrait ? PORTRAIT_LIFT * (1 - macro) : 0);
  const look = target.clone().addScaledVector(B.right, -c.off[0] * halfW).addScaledVector(B.up, -offY * halfH);
  // roll most of the phone's lean out, so the screen reads upright (a little lean stays: it's held)
  const f = look.clone().sub(pos).normalize();
  const r = new THREE.Vector3().crossVectors(f, V(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f);
  const lean = Math.atan2(B.up.dot(r), B.up.dot(u));
  return { pos, look, fov: c.fov, focus: dist, aperture: dist * lerp(APERTURE, APERTURE_MACRO, macro), roll: -LEVEL * lean };
}

/** pose the camera on the held phone's screen */
function phoneShot(ctx: SectionCtx, phone: MnPhone, c: Cam, macro = 0) {
  const f = phoneCam(ctx, phone, c, macro);
  ctx.cin.shot(f.pos, f.look, { fov: f.fov, focus: f.focus, aperture: f.aperture, roll: f.roll });
}

/** the bridge's screens are near white on black and drained of colour, so the room's glow fogged their big titles: less of it here */
const BR_GLOW = { halation: 0.14, bloom: 0.17 };
/** the room's low-light phone-camera grade, drained */
function gradeRoom(ctx: SectionCtx, sat: number, exposure = 1) {
  const g = ctx.cin.grade;
  g.grain = ROOM_GRADE.grain;
  g.halation = BR_GLOW.halation;
  g.bloom = BR_GLOW.bloom;
  g.vignette = ROOM_GRADE.vignette;
  g.aberration = ROOM_GRADE.aberration;
  g.contrast = ROOM_GRADE.contrast;
  g.lift = [...ROOM_GRADE.lift];
  g.saturation = sat;
  g.exposure = exposure;
}


const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const T = brTimes(ctx);
    const phone = await MnPhone.create(cin, { room: true, hand: true });
    ctx.group.add(phone.group);
    phone.screen.draw = (c, t) => {
      const shot = shotAt(T, t);
      const id = screenFor(shot.id, t, T);
      const drain = minJerk(seg(t, T[DRAIN.from], T[DRAIN.to]));
      const gray = id === 'labs' ? drain : (GRAY[id] ?? 1);
      // the orb's core shows on "for now" and "I made it"
      const core = Math.max(seg(t, T.for - 0.05, T.for + 0.15) * (1 - seg(t, T.nowEnd + 0.3, T.nowEnd + 0.9)), seg(t, T.i - 0.05, T.made) * (1 - seg(t, T.madeEnd + 0.4, T.madeEnd + 1.0)));
      drawBrScreen(id, c, t, T, { gray, core, breath: orbBreath(ctx.clock, t) });
    };
    const routes = new RouteMap(cin);
    routes.group.position.copy(ROUTES_AT);
    routes.group.updateMatrixWorld(true);
    ctx.group.add(routes.group);
    const earth = new NightEarth(cin);
    ctx.group.add(earth.group);
    const cure = new LabelPrinter(cin);
    cure.group.position.copy(CURE_AT);
    cure.group.updateMatrixWorld(true);
    ctx.group.add(cure.group);
    const orb = new MnOrb();
    ctx.group.add(orb.mesh);
    // the orb's pastel light on the strip and the printer
    const orbLight = new THREE.PointLight(new THREE.Color(MN.lilac), 6, 12, 2);
    ctx.group.add(orbLight);
    const win = new NightWindow(cin);
    ctx.group.add(win.group);
    ST.set(ctx, { T, phone, routes, earth, cure, orb, orbLight, win });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx)!;
    const id = shotAt(st.T, t).id;
    if (PHONE_SHOTS.includes(id)) st.phone.prepare(t);
    if (id === 'routes') st.routes.prepare(t, routeWaves(st.T, t));
  },

  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, phone } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const P = cin.portrait;
    const shot = shotAt(T, sub.frameT);
    const u = clamp01((t - shot.t0) / (shot.t1 - shot.t0));
    const kick = ctx.clock.audio.kickP(t);
    const isPhone = PHONE_SHOTS.includes(shot.id);
    phone.group.visible = isPhone;
    st.routes.group.visible = shot.id === 'routes';
    st.earth.group.visible = shot.id === 'earth';
    st.cure.group.visible = shot.id === 'cure';
    st.orb.mesh.visible = shot.id === 'cure';
    st.orbLight.visible = shot.id === 'cure';
    st.win.group.visible = false;
    cin.scene.background = new THREE.Color(0x000000);
    if (isPhone) {
      // the thumb: taps the alibi chip (REPORT) and "Mild" (HEALTH); rests otherwise
      let thumb = null;
      let taps: number[] = [];
      if (shot.id === 'report') {
        const q = reportChip();
        thumb = phone.tapAt(t, [...reportKeys(T), { x: q.x, y: q.y, t: reportTap(T) }], THUMB_REST);
        taps = [reportTap(T)];
      } else if (shot.id === 'health') {
        const n = BR_HEALTH.levels.length;
        const sw = (HEALTH.card.w - 28) / n;
        const x = HEALTH.card.x + 14 + BR_HEALTH.pick * sw + sw / 2;
        const y = HEALTH.card.y + 84 + 22;
        thumb = phone.tapAt(t, [{ x, y, t: T.sore + 0.02 }], THUMB_REST);
        taps = [T.sore + 0.02];
      } else if (shot.id === 'alert') {
        // the alert's buzz: three pulses
        taps = [T.theres, T.theres + 0.14, T.theres + 0.28];
      }
      // the room's own window is off: the NightWindow draws it, defocused (placed after phone.update: the pose is set)
      phone.update(t, { pose: BR_POSE, thumb, taps, rest: shot.id === 'chain' ? THUMB_REST_CHAIN : THUMB_REST, bright: 1 + 0.04 * kick, roomWindow: false, backdrop: 0 });
      const ref = phoneCam(ctx, phone, CAMS[shot.id][P ? 'p' : 'l'][1]);
      st.win.place(ref.pos, ref.look, ref.fov, cin.W / cin.H, P, BR_WINDOW[P ? 'p' : 'l']);
      // the camera
      const c = CAMS[shot.id][P ? 'p' : 'l'];
      let cam = lerpCam(c[0], c[1], minJerk(u));
      let macro = 0;
      const ci = shot.id === 'scan' ? cutIn(sub.frameT, t, T.it, SCAN_PUSH) : shot.id === 'jobs' && !P ? cutIn(sub.frameT, t, T.barely, JOBS_PUSH) : shot.id === 'report' ? cutIn(sub.frameT, t, T.i, REPORT_PUSH) : null;
      if (ci?.on && shot.id === 'scan') {
        const fa = screenAnchor('scan.footnote', KIT.h);
        const sz = SCAN_PUSH.size[P ? 'p' : 'l'];
        cam = { ...cam, u: fa.u, v: fa.v, size: lerp(sz[0], sz[1], ci.k), off: SCAN_PUSH.off[P ? 'p' : 'l'], tilt: [c[1].tilt[0] * 0.5, c[1].tilt[1] * 0.5] };
        macro = 1;
      } else if (ci?.on && shot.id === 'jobs') {
        const sz = JOBS_PUSH.size.l;
        cam = { ...cam, u: 0.5, v: JOBS_PUSH.y / KIT.h, size: lerp(sz[0], sz[1], ci.k), off: JOBS_PUSH.off, tilt: c[1].tilt };
        macro = 1;
      } else if (ci?.on && shot.id === 'report') {
        const oa = screenAnchor('report.orb', KIT.h);
        const sz = REPORT_PUSH.size[P ? 'p' : 'l'];
        // 16:9 centres just left of the orb; 9:16 keeps the screen's whole width (the slip-ups and the orb together)
        cam = { ...cam, u: P ? 0.5 : oa.u - 0.12, v: oa.v + (P ? 0.17 : 0.08), size: lerp(sz[0], sz[1], ci.k), off: (P ? REPORT_PUSH.offP : REPORT_PUSH.offL) ?? cam.off, tilt: c[1].tilt };
      }
      phoneShot(ctx, phone, cam, macro);
      st.win.update({ t, amt: BR_WINDOW_AMT, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: BR_WINDOW_LENS });
      const drain = minJerk(seg(t, T[DRAIN.from], T[DRAIN.to]));
      gradeRoom(ctx, shot.id === 'labs' ? lerp(1, DRAIN.roomSat, drain) : DRAIN.roomSat, 1 + 0.05 * kick);
    } else if (shot.id === 'routes') {
      const c = P ? ROUTES_CAM.p : ROUTES_CAM.l;
      const k = minJerk(seg(t, T.youll - 0.1, T.willEnd + ROUTES_RISE_TAIL));
      const hub = st.routes.hubWorld();
      const ctr = st.routes.pageWorld(0.5, 0.56);
      const aPos = hub.clone().add(c.a.off);
      const aLook = hub.clone().add(c.a.look);
      const bPos = ctr.clone().add(c.b.off);
      const bLook = ctr.clone().add(c.b.look);
      // rise along an arc (up first, then back), so the page opens out under the lens
      const pos = aPos.clone().lerp(bPos, k);
      pos.y += Math.sin(Math.PI * k) * 0.6;
      const look = aLook.clone().lerp(bLook, minJerk(seg(k, 0, 0.9)));
      const fov = lerp(c.a.fov, c.b.fov, k);
      cin.shot(pos, look, { fov, focus: pos.distanceTo(look), aperture: ROUTES_CAM.aperture * (1 - 0.7 * k) });
      st.routes.update(t);
      gradeRoom(ctx, ROUTES_CAM.grade.sat, READING_LIGHT.exposure);
      cin.grade.grain = 0.06;
      cin.grade.vignette = 0.45;
    } else if (shot.id === 'earth') {
      const v = earthView(T, t, P);
      st.earth.update(t, v, { blue: minJerk(seg(t, T.every - 0.1, T.youEnd)), sites: t - T.chip });
      const cam = st.earth.camera(v);
      cin.shot(cam.pos, cam.tgt, { fov: v.fov, roll: v.roll, aperture: 0.004, focus: cam.pos.distanceTo(cam.tgt) * 0.98 });
      gradeRoom(ctx, EARTH_GRADE.sat, EARTH_GRADE.exposure);
      cin.grade.grain = 0.06;
      cin.grade.halation = 0.28;
      cin.grade.vignette = 0.5;
    } else {
      // CURE: the label printer and the orb
      const feed = cureFeed(T, t);
      st.cure.update(t, feed);
      const oc = CURE_AT.clone().add(P ? CURE_ORB.off.p : CURE_ORB.off.l);
      const flare = seg(t, T.choose - 0.05, T.choose + 0.2) * (1 - seg(t, T.them, T.themEnd + 0.4));
      st.orb.update({ center: oc, radius: CURE_ORB.r, t, breath: orbBreath(ctx.clock, t), core: CURE_ORB.core + CURE_ORB.coreFlare * flare, glow: CURE_ORB.glow, spin: t * 0.2 });
      st.orbLight.position.copy(oc).add(V(-0.3, 0.25, 0.2));
      st.orbLight.intensity = CURE_LIGHT.orb + CURE_LIGHT.flare * flare;
      st.orbLight.distance = CURE_LIGHT.reach;
      st.cure.overhead.intensity = CURE_LIGHT.overhead;
      st.cure.overhead.angle = CURE_LIGHT.cone;
      st.cure.overhead.penumbra = CURE_LIGHT.soft;
      st.cure.fill.intensity = CURE_LIGHT.fill;
      st.cure.shell.forEach((m, i) => (m.envMapIntensity = CURE_LIGHT.shell[i]));
      const c = P ? CURE_CAM.p : CURE_CAM.l;
      const slot = st.cure.slot;
      const pos = slot.clone().add(c.a.clone().lerp(c.b, minJerk(u)));
      const look = slot.clone().add(c.look);
      // focus on the strip's newest label; the orb behind stays a soft glowing presence
      const lp = st.cure.labelPoint(Math.max(0, Math.ceil(feed) - 1), 0.5, 0.5, feed);
      cin.shot(pos, look, { fov: c.fov, focus: pos.distanceTo(lp), aperture: CURE_CAM.aperture });
      gradeRoom(ctx, CURE_GRADE.sat, CURE_GRADE.exposure);
      cin.grade.grain = 0.07;
      cin.grade.vignette = CURE_LIGHT.vignette;
      cin.grade.ao = P ? CURE_GROUND.ao : CURE_GROUND.aoL;
      cin.grade.contact = CURE_GROUND.contact;
    }
  },

  hud(ctx, t) {
    const st = ST.get(ctx)!;
    const { T } = st;
    const cin = ctx.cin;
    const c = cin.hud;
    const shot = shotAt(T, t);
    const P = cin.portrait;
    const out = 1 - seg(t, shot.t1 - CAP.fade, shot.t1);
    const cap = (text: string, tIn: number, id: string) => {
      const k = seg(t, tIn, tIn + 0.45) * out;
      if (k <= 0) return;
      const B = shot.id === 'jobs' && !P ? JOBS_CAP.boxL : shot.id === 'routes' ? ROUTES_CAP[P ? 'p' : 'l'] : shot.id === 'report' ? (P ? REPORT_CAP_P : REPORT_CAP) : P && (shot.id === 'chain' || shot.id === 'contacts' || (shot.id === 'jobs' && !SEAT_OLD)) ? TOP_CAP_P : CAP_BOX[P ? 'p' : 'l'];
      c.save();
      c.scale(B.k, B.k);
      uiCaption(c, { x: B.x / B.k, y: B.y / B.k, w: B.w / B.k, h: B.h / B.k }, text, { k, id: `mini/br/${id}` });
      c.restore();
    };
    if (shot.id === 'labs') cap(BR_LABS.caption, T.rivalEnd + CAP.in, 'cap-labs');
    if (shot.id === 'chain') cap(BR_CHAIN.caption, T.chipsEnd + CAP.in, 'cap-chain');
    if (shot.id === 'routes') cap(BR_ROUTES.caption, T.everyone, 'cap-routes');
    if (shot.id === 'report') cap(BR_REPORT.caption, T.leakEnd + 0.1, 'cap-report');
    if (shot.id === 'earth') cap(BR_EARTH.caption, EARTH_CAP_ON_EVERY ? T.every : T.runs, 'cap-earth');
    if (shot.id === 'cure') cap(BR_CURE.caption, T.choose, 'cap-cure');
    if (shot.id === 'contacts') cap(BR_CONTACTS.caption, T.goneEnd, 'cap-contacts');
    if (shot.id === 'jobs') cap(BR_JOBS.caption, T.androids + JOBS_CAP.in, 'cap-jobs');
  },

  lyrics(ctx, t): LyricLook {
    const look0 = brLook(ctx, t);
    // a line held to the cut into its shot (SPOT_ON_CUT) is whole by its first word
    const st0 = ST.get(ctx);
    const look = st0 && SPOT_ON_CUT[ctx.cin.portrait ? 'p' : 'l'].includes(shotAt(st0.T, t).id) ? { ...look0, wholeByFirst: true } : look0;
    // the look's theme (pale paper for ink on the magazine, the cure's label in 9:16) follows the shot ON SCREEN, so it flips
    // on the cut: the spot moves ahead of the cut with the incoming line (spotTime), and its theme went with it, so a pale
    // fog showed over the dark room, or a dark smudge over the map, for a few frames before each cut (sweep 9)
    const st = ST.get(ctx);
    if (!st) return look;
    const real = shotAt(st.T, t).id;
    const paperNow = real === 'routes' || (SEAT_OLD && ctx.cin.portrait && real === 'cure');
    const paperLook = look.voices?.lead?.theme === 'paper';
    if (paperNow === paperLook) return look;
    return paperNow ? { ...look, voices: { ...VOICES.voices, lead: { font: 'sans', theme: 'paper' } } } : { ...look, ...VOICES };
  },

  samples: 8,
  // the macro pushes (the footnote, the last job) use a shorter shutter so the small type stays crisp
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return SHUTTER;
    const { T } = st;
    const id = shotAt(T, t).id;
    if (id === 'scan' && t > T.it - SCAN_PUSH.lead) return PUSH_SHUTTER;
    if (id === 'jobs' && !ctx.cin.portrait && t > T.barely - JOBS_PUSH.lead) return PUSH_SHUTTER;
    if (id === 'report' && t > T.i - REPORT_PUSH.lead) return PUSH_SHUTTER;
    return SHUTTER;
  },
};

/** the shots whose first line waits for the cut into them (sweep 10 round 8, lyric-spot.ts): the spot switches on the cut,
 *  so the kit holds the line there, and `wholeByFirst` has it whole by its first word. 16:9 and 9:16: CONTACTS ("Half a
 *  year: one in ten are gone" faded in across the slip's print in the cure shot's last eight frames, 156.03-156.27).
 *  9:16: JOBS ("The androids fill the empty jobs" faded in over the Favourites header, 161.27-161.53; in 16:9 the two
 *  shots share the dark room at the left, so nothing lies under it) */
/** Round 9: ROUTES too, both aspects ("You'll probably catch it" was still a blur while "You'll" was sung, 137.90-138.05;
 *  the cut is at 137.78). `?mnatlascut=0` leaves it out (round 8; it was `mnatlas`, which round 6's reading light in
 *  br-route.ts already answers to) */
const ATLAS_ON_CUT_OLD = typeof location !== 'undefined' && location.search.includes('mnatlascut=0');
const ATLAS_CUT: Shot[] = ATLAS_ON_CUT_OLD ? [] : ['routes'];
const SPOT_ON_CUT: { l: Shot[]; p: Shot[] } = HAND_OLD ? { l: [], p: [] } : { l: ['contacts', ...ATLAS_CUT], p: ['contacts', 'jobs', ...ATLAS_CUT] };
/** the read-along's spot and voice in the bridge, by the shot its incoming line belongs to (section.lyrics settles the theme) */
function brLook(ctx: Parameters<NonNullable<typeof section.lyrics>>[0], t: number): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...VOICES, clearFirst: true, place: P ? 0.91 : 0.62, x: P ? 0.5 : 0.27, width: P ? undefined : 0.4, pulse: 0.3 };
    const { T } = st;
    // the read-along moves to a new spot at each cut and at the three close-ups ("I made it", "It cures", "Barely"),
    // by spotTime (lyric-spot.ts): as the incoming line appears, once the older line has all but faded (they used to
    // switch on fixed leads, up to 0.4 s early, moving a line that was still fully on screen)
    const at = { report: T.i - REPORT_PUSH.lead, scan: T.it - SCAN_PUSH.lead, jobs: T.barely - JOBS_PUSH.lead };
    // (not at the cuts of SPOT_ON_CUT: there the spot switches on the cut and the kit holds the line to it)
    const onCut = SPOT_ON_CUT[P ? 'p' : 'l'];
    const ts = spotTime(ctx.clock.lines, t, [...cutList(T).filter((c) => !onCut.includes(c[0])).map((c) => c[1]), at.report, at.scan, at.jobs]);
    // REPORT holds its own spots on the picture's time, not the incoming line's (sweep 10 round 3): the twist line comes in
    // with its cut-in and stays to the cut to HEALTH, and "Just a sore throat" waits for that cut (the spot used to move
    // 3 or 4 frames early, so each line ghosted in over the shot before its own)
    const pin = !MADE_OLD && shotAt(T, t).id === 'report';
    const shot = pin ? 'report' : shotAt(T, ts).id;
    const madeOn = pin ? t >= at.report : ts >= at.report;
    // 9:16 "Barely": in the empty space beside "0 open" (low, it covered a listing)
    if (P && shot === 'jobs' && ts >= at.jobs) return { ...VOICES, clearFirst: true, ...BARELY_LYRIC_P, pulse: 0.3 };
    // 9:16 "I made it": the phone fills the frame; the whisper sits in the gap above the comment card
    if (P && shot === 'report' && madeOn)
      return MADE_OLD ? { ...VOICES, clearFirst: true, place: REPORT_LYRIC_P, pulse: 0.3 } : { ...madeVoices(MADE_LYRIC_P.scale), clearFirst: true, place: MADE_LYRIC_P.place, x: MADE_LYRIC_P.x, width: MADE_LYRIC_P.width, pulse: 0.3 };
    // 9:16 JOBS: the screen runs off the frame's foot, so "The androids…" sits beside the count, where "Barely" comes
    // (at the foot it lay on the listings)
    if (P && shot === 'jobs') return { ...VOICES, clearFirst: true, ...JOBS_LYRIC_P, pulse: 0.3 };
    // 9:16 "It cures Alzheimer's": the footnote stands near the middle and the whisper just under it (`FOOT_MID`)
    if (P && shot === 'scan' && ts >= at.scan && !FOOT_MID_OLD && !SCAN_P_OLD) return { ...VOICES, clearFirst: true, place: FOOT_MID.lyric, pulse: 0.3 };
    // 9:16: the phone sits high and the words take the band below it
    if (P && PHONE_SHOTS.includes(shot)) return { ...VOICES, clearFirst: true, place: 0.91, pulse: 0.3 };
    // 16:9 "Barely": the cut-in; the word sits on the dark room left of the phone, under the caption
    if (!P && shot === 'jobs' && ts >= at.jobs) return { ...VOICES, clearFirst: true, ...BARELY_LYRIC_L, pulse: 0.3 };
    // 16:9: in the macro push on the footnote, the words drop below it
    if (!P && shot === 'scan' && ts >= at.scan) return { ...VOICES, clearFirst: true, place: 0.8, x: 0.5, width: 0.7, pulse: 0.3 };
    // 16:9: in the push to the orb on "I made it", the whisper sits low, under the cards
    if (!P && shot === 'report' && madeOn)
      return MADE_OLD ? { ...VOICES, clearFirst: true, place: 0.86, x: 0.27, width: 0.4, pulse: 0.3 } : { ...madeVoices(MADE_LYRIC_L.scale), clearFirst: true, place: MADE_LYRIC_L.place, x: MADE_LYRIC_L.x, width: MADE_LYRIC_L.width, pulse: 0.3 };
    // 16:9 HEALTH: the phone comes closest here: the words stay clear of its edge
    if (!P && shot === 'health') return { ...VOICES, clearFirst: true, place: 0.62, x: 0.22, width: 0.32, pulse: 0.3 };
    // 16:9: the phone sits right of centre and the words sit on the dark room at the left
    if (!P && PHONE_SHOTS.includes(shot)) return { ...VOICES, clearFirst: true, place: 0.62, x: 0.27, width: 0.36, pulse: 0.3 };
    // 9:16 the cure: the line crosses the pale label and the counter: ink, with the theme's pale ground under it
    // (sweep 10 round 4: no more; the line has bare counter right of the labels, `CURE_LYRIC_P`)
    if (P && shot === 'cure' && !SEAT_OLD) return { ...VOICES, clearFirst: true, ...CURE_LYRIC_P, pulse: 0.3 };
    if (P && shot === 'cure') return { clearFirst: true, voices: { ...VOICES.voices, lead: { font: 'sans', theme: 'paper' } }, place: 'low', pulse: 0.3 };
    // the magazine: the words are printed in ink on the page, no dark smudge under them on the paper
    if (shot === 'routes') return { clearFirst: true, voices: { ...VOICES.voices, lead: { font: 'sans', theme: 'paper' } }, place: P ? 0.86 : 0.885, pulse: 0.3, ...(ATLAS_SCRIM !== undefined ? { scrim: ATLAS_SCRIM } : {}) };
    // the cure: the words sit under the orb, right of the labels
    if (!P && shot === 'cure') return { ...VOICES, clearFirst: true, ...CURE_LYRIC_L, pulse: 0.3 };
    return { ...VOICES, clearFirst: true, place: 'low', pulse: 0.3 };
}

export default section;
