import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { seg, clamp01, hash } from '../../../kit/anim.ts';
import { minJerk, easeIO } from '../../../kit/motion.ts';
import { PcRoom, ROOM as RM, flickerOn, softStrike, type RoomState } from '../../../heroes/pc-room.ts';
import { buildSet, type PcSet } from './hook-set.ts';
import { SUNG as ROOM, layFilmLook, flag10 } from '../look.ts';
import { ARM } from '../../../heroes/pc-hand.ts';
import { V3 } from '../copy.ts';
import { PC } from '../palette.ts';
import { v3Times, type V3Times } from './v3-time.ts';
import { Chart, ChartMarks, CHART, NOTE_CLEAR } from './v3-chart.ts';
import { drawRace } from './v3-race.ts';
import { fontsReady } from './e-art.ts';
import { Specimen } from './v3-grown.ts';
import { Slips } from './v3-slips.ts';
import { Plans } from './v3-plans.ts';
import { PcHand, POSES, mixPose, leverMatrix, deskBasis, solveHook, solveReach, solveKnob, knobBasis, ROD_KNOB, HOOK_BASIS, OFF_LEVER, offPlate, OFF_PLATE } from './v3-hand.ts';
import { SHARED } from '../copy.ts';
import type { HandPose } from '../../../heroes/ay-hand.ts';
import { bellN, bellQ, poseVec, vecPose } from '../../../kit/hand-motion.ts';
import { contactCheck, boxOf, boxDistance, type Box } from '../../../kit/contact.ts';

/**
 * VERSE 3 · 190.8–235.6 · CHECK THE AI FOR CURSES (builder E).
 * Storyboard: docs/storyboard-14.md › V3. Brief: docs/book/14-prompt-critical.md. Book: Ch. 10, NUCLEAR REACTORS,
 * the four lessons (transistors switch faster than neutrons multiply; the hominid margin; reactors don't redesign
 * themselves or fool their operators; hundreds of billions of weights) and the extra lesson (shut it down the moment
 * it acts strange). All in A's control room (heroes/pc-room.ts), dark after the drop: only the amber bulkhead lamps,
 * the instruments' own light and the AI's blue.
 *
 * Shots (chosen by the FRAME's time; each cut keyed to its line's first word):
 *   S1 DUMB      "A reactor can't think…" → "…everything was fine."   the REACTOR curse panel, its four lamps steady and
 *                dumb; its tile's three phrases light on think / plan / lie; two callouts (V3.dumb) on L2 and L3
 *   S2 POWER     "An AI could do both. So check it for curses."         across to the AI twin: it powers up in AI blue;
 *                its tile (CAN THINK · CAN PLAN · CAN LIE) lights on "could do both"; its four lamps wait, dark
 *   S3a SPEED?   "Speed?"            the AI's SPEED lamp lights, its WORSE tile clunks on
 *   S3b RACE     "It runs on chips…" the CRT: the spark chain against a chip (v3-race.ts)
 *   S4a MARGINS? "Margins?"          the AI's NARROW MARGINS lamp + WORSE
 *   S4b CHART    "For millions of years…" → "…where it lies."   the strip-chart (v3-chart.ts): apes flat for ages, a
 *                hair smarter, then farms · writing · science · skies; grease-pencil marks on the glass: HANDY HELPER /
 *                TAKES OFF ON ITS OWN a hair apart, WHERE? NOBODY KNOWS
 *   S5a FEEDS?   "Feeds itself?"     the AI's FEEDS ITSELF lamp + WORSE
 *   S5b PLANS    "A smart enough AI could build a smarter one…"   blueprints on the desk (v3-plans.ts)
 *   S6a COMPL.?  "Complications?"    the AI's COMPLICATIONS lamp + WORSE
 *   S6b SPECIMEN "Nobody built it piece by piece. It was grown, billions of numbers nobody can read."   the inspection
 *                window's shutter rises on No. 03's grown organism (v3-grown.ts); a cut in to the label on "piece"
 *                (UNDERSTOOD 0.000%), then one pull back to the whole specimen on "grown"
 *   S6c STRANGE  "So when it starts acting strange,"   the AI panel and the window: the lamps stutter, the mind twitches
 *   S7a LEVERS   "don't pull the brake rods out."   the hand over the brake-rod levers; it lets them be
 *   S7b OFF      "Shut it down."     the hand throws OFF under the AI panel; the AI goes dark
 * Words: copy.ts V3 (+ SHARED.curses, SHARED.room.off). Word times: v3-time.ts. Edit map: ../EDIT.md (E · V3).
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** debug views (?pcedbg=1): side-on cameras for contact checks */
const DBG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('pcedbg');
/** framing trials (?pcecam=px,py,pz,ax,ay,az,fov): replaces S7A_CAM / S7B_CAM (whichever shot the frame is in) */
const CAMQ = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('pcecam')?.split(',').map(Number) : undefined;
const camTrial = (D: { pos: THREE.Vector3; aim: THREE.Vector3; fov: number }) =>
  CAMQ && CAMQ.length >= 7 ? { pos: V(CAMQ[0], CAMQ[1], CAMQ[2]), aim: V(CAMQ[3], CAMQ[4], CAMQ[5]), fov: CAMQ[6] } : D;

// ---------------------------------------------------------------- tweakables (seconds, metres; room = world)
/** the emergency lamps strike this long after the section starts (black before: the drop ended in the dark) */
const EMERGENCY_AT = 0.12;
/** how the emergency lamps strike (pc-room softStrike): one soft catch, then a swell (mv-flash: the fluorescent
 *  strike's three blinks lit the reactor panel 3.5 times a second in the 9:16 top-left, 190.97-191.97) */
/** Sweep 10 round 9 (`&ping14=0` = before): the catch (`ping` 0.4 for `hold` 0.07 s) lit the whole reactor panel for two
 *  frames in the black at 190.92-190.98, then it fell back to `low` and swelled: a pop before the verse. Now no catch:
 *  the lamps come straight up from `low` on the swell */
const EMERGENCY_STRIKE14 = flag10('ping14');
const EMERGENCY_STRIKE = { ping: EMERGENCY_STRIKE14 ? 0 : 0.4, hold: 0.07, low: 0.05, swellAt: 0.25, swellDur: 0.5 };
/** Sweep 10 round 9 (`&slip14=0` = before): the reactor's lit CAN'T THINK · CAN'T PLAN · CAN'T LIE tiles belong to its
 *  verse (S1, S2). They stayed lit to the end and sat cut at the frame's upper left, the brightest thing in it, in
 *  "acting strange" and the throw (S6c, S7b, 230.4-236). They go unlit at the cut into S3b (the CRT, `l6`: the panel is
 *  off the frame there), so every later shot sees them dark; the AI's blue CAN tiles stay */
/** Sweep 10 round 9 (`&lamps14=0` = before): in S1 and S2 (192-201) the bulkhead over the hall's middle (pc-room
 *  `emergencyEach`, index 2: up and to the left of the REACTOR panel, in front of the board) pooled on the panel's top:
 *  the two upper lamps' domes and chrome bezels burned white and the REACTOR, SPEED and NARROW MARGINS plates went pale.
 *  In those two shots it runs at `front` of the others, and the two upper lamps' own glow is trimmed to `trim` (per
 *  lamp, SPEED first) of the lower two's, so the four lamps burn alike and the four names read alike */
const PANEL_POOL = { on: flag10('lamps14'), front: 0.3, trim: [0.8, 0.9, 1, 1] };
/** Sweep 10 round 10 (`&paper14=0` = before): with the bulkhead at `PANEL_POOL.front` the two typed slips (v3-slips.ts)
 *  went from orange paper to a dull brown and their red answers stopped reading as red (195.2-198.4 in 16:9,
 *  194.4-200.4 in 9:16). For as long as the bulkhead is down (the same window, to the cut into S3a) the slips' paper
 *  answers the light `k` times as strongly as drawn: the same lamps on it, the paper and its red ink as bright as in
 *  the release (r17). The lamps, the panel and every other shot are as they were */
const SLIP_LIGHT = { on: flag10('paper14'), k: 2.6 };
/** Sweep 10 round 10 (`&sliver14=0` = before): 9:16 S2, where the pan rests on the AI twin (199.0-200.45), a white
 *  sliver of the reactor's lit CAN'T LIE tile stayed at the left edge (about 15 px of 540). The rest sits `dx` m
 *  further right (9:16 only), so the reactor's tiles leave the frame whole on the pan */
const S2_REST_P = { on: flag10('sliver14'), dx: 0.035 };
/** Sweep 10 round 10 (`&cut14=0` = before): 9:16 S3a (the SPEED lamp, 200.45-201.42), the next line's three-row plate
 *  ("It runs on chips…") swaps in on the label 0.4 s before the cut and grew up over the AI's SPEED row, half hiding
 *  the WORSE tile that had just lit (201.0-201.4). The label's foot sits at `p` of the frame's height in this shot
 *  (was LAMP_LYRIC.p), so the taller plate stops under the SPEED row and above NARROW MARGINS. (The kit's
 *  `arriveOnCut` does not apply: the lamp shots' clearFirst swap has its own schedule) */
const S3A_LYRIC_P = { on: flag10('cut14'), p: 0.625 };
const REACTOR_TILES_OFF = { on: flag10('slip14'), cut: (T: V3Times) => T.l6 - 0.05 };
/** each AI lamp lights this long after its curse word; its WORSE tile this long after the lamp */
const LAMP_LAG = 0.02;
const WORSE_LAG = 0.32;
/** how long a lamp takes to come up (a filament warming) */
const LAMP_RISE = 0.09;
/** the reactor's tile: each phrase fades in over this */
const PHRASE_RISE = 0.14;
/** the AI's power-up: from the line's start, how long the panel takes to come up (with a flutter) */
const POWER_RISE = 0.55;
/** S1: the reactor panel push (metres closer over the shot) and the drift right */
const S1_PUSH = 0.28;
/** S1: the one move from the whole panel in to the two lower rows runs from S1_MOVE[0] before L1 ends to S1_MOVE[1] after
 *  L2 starts (s) */
const S1_MOVE = [0.5, 1.4];
/** S5b: the pull back from AI No. 1 to both sheets runs from PLANS_PULL[0] before L15 to PLANS_PULL[1] after its
 *  "smarter" (s) */
const PLANS_PULL = [0.7, 0.95];
/** 9:16's pull goes further across (to AI No. 2's bigger sheet), so it takes longer, from before AI No. 1's line
 *  ends (mv7-14: it peaked at 42 px a frame in 2.5 s) */
const PLANS_PULL_P = [1.7, 1.25];
/** …and it cruises: this share of it at each end eases in and out (velocity on a smoothstep ramp), the middle runs at
 *  an even speed, so its peak is 1.43 × its mean instead of minJerk's 1.88 (mv7-14 sweep 7: 9:16 peaked at 34 px a
 *  frame; [1.0, 1.25] under minJerk) */
const PLANS_EASE_P = 0.3;
/** an eased move that cruises: velocity ramps up (smoothstep) over the first `a` of it, holds, ramps down over the last */
function cruise(u: number, a: number): number {
  const x = clamp01(u);
  const I = (v: number) => v * v * v - (v * v * v * v) / 2;
  const p = x < a ? a * I(x / a) : x > 1 - a ? 1 - a - a * I((1 - x) / a) : a / 2 + (x - a);
  return p / (1 - a);
}
/** S6b: the window is held still from the cut (its glow comes up); a CUT in to the museum label (WIRING DIAGRAM: NONE)
 *  SPEC_CUT s before the first "piece", held; then one slow pull back to the whole specimen from back[0] before "grown"
 *  to back[1] after "nobody" (s; 9:16 `backP`: its label frame is closer, so the same move runs longer: 34 px a frame at `back`). mv-cam-c: it was a push in from before the cut and straight back out, the label held
 *  0.03 s (peaks 39 px/f 16:9, 49 9:16, starting on the cut) */
const SPEC_CUT = 0.06;
const SPEC_MOVES = { back: [0.25, 0.1], backP: [0.25, 0.95] };
/** S6b: the window's opening frame (m wide, high) */
const SPEC_WIN = { l: [0.78, 0.66], p: [0.68, 0.58] };
/** S6b 9:16: the cut in to the museum label: the frame's width (m) and its centre's offset from the card (m), so the plate under
 *  the window stays off the frame; the lyric's place under the card */
const SPEC_LAB_P = { w: 0.24, x: 0.01, y: 0.118, lyric: 0.885 };
/** S4b: the camera's distance from the paper in the tilt (macro), and at the pull-back */
const CHART_NEAR = 0.36;
const CHART_FAR_PAD = 1.12;
/** S4b 16:9: where the pull-back's frame centres on the window (share of the window's height above its centre). Sweep 7:
 *  at 0.2 the read-along ("…Nobody knows where it lies.") sat on the glass's own NOBODY KNOWS; at 0.1 the marks ride
 *  higher in the frame and the line sits on the clear paper under them (the legend came down the header to stay in;
 *  the pull-back is now almost straight back from the climb's framing) */
const CHART_FAR_DY = 0.09;
/** S4b 9:16: the pens' framing (m of paper across, its offsets right and up): wide enough that A LITTLE SMARTER and
 *  the years, pencilled right of the blue line, stay whole (sweep 2026-10-30: at 0.26 m they ran off the right edge,
 *  A LITTLE SMARTI, 208.8-210.0), and low enough that the pens' legend over the rail stays out of the top edge */
const PENS_P = { w: 0.46, dx: -0.002, dy: -0.014 };
/** …in 9:16 the pull-back stops closer, on the AI marks (width share of the paper, offsets): they read bigger */
/** (sweep 10 round 4: at dx 0.012 the red pen's WHAT THEY CAN DO tab and its knob touched the frame's right edge,
 *  214.3-216.8; the frame sits a little further right, over paper that was empty on the left. `&fix11=0` = before) */
const CHART_FAR_P = { w: 0.8, dx: flag10('fix11') ? 0.03 : 0.012, dy: 0.12 };
/** depth of field: aperture radius (m) for macros and for the room */
const AP_MACRO = 0.0022;
const AP_ROOM = 0.006;
/** the reactor's typed slips land this long after their lines start ("It never…", "never told…") */
const SLIP_LAG = 0.08;
/** the AI's lamps' level (AI blue reads as blue, not white, below about 0.6) */
const AI_LAMP = 0.5;
/** where the blueprints sit on the desk (x; under the AI twin, right of OFF) */
const PLANS_AT = 2.45;
/** S5b: how far back the camera sits over sheet 1 (near) and over both (far), and where it aims from each sheet
 *  (toward the operator = the sheets sit higher in frame, the read-along on bare desk below them) */
const PLANS_CAM = { near: 0.86, nearAim: V(0, -0.01, 0.05), far: 1.5, farAim: V(0, 0.0, 0.07), farP: 1.2, farAimP: V(0.08, 0.0, 0.1) };
/** S7a: which brake-rod lever the hand reaches for */
const LEVER_K = 4;
/** S7a (sweep 7: the hand lay over the knob gripping nothing, the fingers over the ball and the thumb flat on the
 *  slot plate): it arrives open `above` m over its grip on the knob (v3-hand solveKnob: the hook over the ball, the
 *  index and middle fingers round its side and far side, the thumb tucked under it by the stem), settles onto it over its last `seat` s
 *  (fingers still open, so none sweeps through the ball), then the fingers close round it from `close[0]` s after
 *  landing to `close[1]` s after "rods" (it takes the lever: the temptation), and open again before "out" (LEVER_HOLD) */
const KNOB_GRIP = { above: 0.014, seat: 0.18, close: [-0.02, 0.1] as [number, number], arrive: 0.3 };
/** S7a: the hand turned about the desk normal (rad, + = fingers toward the left): it reaches in from the right */
const HAND_YAW = 0.35;
/** S7a: the reach to the lever (mv-14b r3, review-b: it darted in from the edge and grabbed in 0.3 s). The shot opens
 *  on the operator's hand just in frame, `dist` m out along the arm, nearly still (it starts `from` s before "don't");
 *  on "don't pull" it commits, rides an arc `arc` m over the straight line (over the other knobs, never through them)
 *  and lands over the knob `land` s after "brake", easing in and out (kit/motion easeIO powers); its weight carries it
 *  `settle.amp` m on past the knob along its way and back over `settle.dur` s. The wrist leads: the fingers trail up by
 *  up to `lag` rad while it travels and swing down to the hover as it brakes */
const LEVER_IN = { from: 0.15, land: 0.2, dist: 0.15, arc: 0.03, ease: [1.7, 2.6] as [number, number], settle: { amp: 0.005, dur: 0.4 }, lag: 0.15 };
/** S7a: the decision. From `openLead` s before "out" the fingers open off the knob (open by 0.12 s after it), and
 *  from `outLead` s before "out" the hand lifts `up` m off the desk and draws `back` m toward the operator over
 *  `outDur` s, calmly (it left at 60 px a frame): it lets the brake rods be (sweep 7: the grip holds through "rods"
 *  and lets go on "out"; it opened 0.2 s before it) */
const LEVER_HOLD = { openLead: 0.08, outLead: 0, outDur: 0.7, up: 0.06, back: V(0.03, 0, 0.1) };
/** S7a/S7b cameras: offsets from the lever knob / the OFF lever's pivot (m), aim points, lens; per aspect.
 *  S7a looks down on the row of brake-rod levers from the operator's side: BRAKE ROD POSITIONS over them, their
 *  engraved plate (BRAKE RODS · RAISE / LOWER) in front, the hand reaching in from the right; the lyric below the plate */
const S7A_CAM = {
  l: { pos: V(-0.36, 0.46, 0.7), aim: V(0.04, -0.12, 0.19), fov: 38 },
  p: { pos: V(-0.36, 0.44, 0.7), aim: V(0.0, -0.1, 0.16), fov: 48 },
};
/** S7b is one held frame, low on the operator's left: the OFF lever and its plate in the lower middle, the hand coming
 *  in from the operator (bottom right), the AI twin's lamps, WORSE tiles and CAN tiles above, the REACTOR's CAN'T
 *  tiles at the left (unlit since S3b: REACTOR_TILES_OFF), the lyric on the dark desk front below the plate */
/** (sweep 10 round 3: 16:9 stands a quarter closer, so the hand and the handle are bigger and the anchored arm, ARM_B_IK,
 *  leaves by the right edge an upper arm's length past its elbow; `S7B_CAM_WIDE_L` is the frame before, shown by `&fix10=0`) */
const S7B_CAM_WIDE_L = { pos: V(-0.52, -0.02, 0.92), aim: V(0.28, 0.1, -0.04), fov: 48 };
const S7B_CAM = {
  l: { pos: V(-0.4, -0.02, 0.72), aim: V(0.22, 0.08, -0.04), fov: 48 },
  p: { pos: V(-0.68, -0.05, 0.66), aim: V(0.3, 0.15, -0.04), fov: 50 },
};
/** S7b: focus on the lever's pivot (the hand, the handle and the plate sharp; the panels soft), at this aperture */
const AP_OFF = 0.0018;
/** S7b: the hand arrives on the OFF handle this long before "Shut" (and closes round it); the throw starts THROW_LEAD
 *  before "Shut" and is home just before "down"; the AI dies ON "down", cooling over AI_DIE (lamps, tiles, back-light).
 *  mv7-14: the hand used to close 0.04 s before a 0.34 s throw (a snap: the arm swung down in two frames); now it is
 *  seated and closed a beat early, takes its grip, and the throw runs 0.46 s from just before "Shut" */
const HOOK_ARRIVE = 0.3;
const THROW_LEAD = 0.12;
const AI_DIE = 0.1;
/** S7b, the throw as a pull (sweep 10 round 6; `&throw12=0` = before). It ran 0.44 s on a minimum-jerk curve, whose
 *  middle is steep: the hand crossed most of the lever's arc in four or five frames, a snap on the film's last action.
 *  Now it starts `lead` s before "Shut", is home `past` s after "down" (0.98 of the way on the word, where the AI dies)
 *  and takes a sine ease, a third slower at its fastest */
const THROW12 = { on: flag10('throw12'), lead: 0.17, past: 0.05 };
/** S7: the forearm's world direction (wrist → elbow): from the operator standing in front (S7a), a little to the
 *  left of OFF (S7b); during the throw the arm follows the lever this much (the rest is the wrist bending) */
const ARM_A = V(0.36, 0.02, 0.93);
const ARM_B = V(0.12, -0.42, 0.9);
const ARM_FOLLOW = 0.4;
/** S7: the upper arm, the shoulder from the elbow (world, m; pc-hand ArmRig: the elbow bends, no straight beam of sleeve) */
const SHOULDER_A = V(0.02, 0.28, 0.08);
/** S7b's low camera sees the forearm come from the lower right toward the lens: its elbow is off the frame (a straight
 *  sleeve; an upper arm rose into the AI twin's panel there) */
const SHOULDER_B = null;
/** S7b (sweep 10 round 3): the arm is a real one and it is anchored. The shoulder stands still in the world, off the
 *  frame's right (`at`: m from where the wrist is when the hand is seated on the handle before the throw); every frame the
 *  elbow is solved between it and the wrist (forearm = pc-hand ARM.forearm, upper arm `upper` m) and hangs toward `pole`.
 *  So the forearm is one forearm long, there is an elbow with its folds, and on the throw the elbow drops as the hand
 *  comes back to him while the arm's root stays where it is. Before, the sleeve ran on straight for 0.85 m to the
 *  frame's edge (ten hand-lengths of tube) and its root swung from the right edge to the bottom in the throw.
 *  He sits and leans in: the shoulder is about level with the handle, and the elbow flares out to his side (`pole`), which
 *  keeps the sleeve off the desk when the throw folds the arm. The upper arm is drawn `drawn` m long, on past the
 *  shoulder's point, so its end is never in the frame.
 *  `ARM_B` and `ARM_FOLLOW` then only steer the way in. `&fix10=0` = the straight sleeve and the old frame */
const ARM_B_IK = { at: V(0.16, -0.19, 0.435), upper: 0.3, drawn: 0.62, pole: V(1, -0.25, 0.3) };
const ARM_B_ANCHORED = flag10('fix10');
/** S7b: the hand comes in along the arm from this far out (m) */
const HOOK_FROM = 0.5;
/** S7a: the hand's own fill (so skin reads as skin under the amber lamps): colour, level, offset from the knob */
const FILL_A = { colour: 0xdfe6ff, level: 0.025, at: V(0.0, 0.3, 0.2) };
/** Sweep 10 round 11 (`&pcsleeve=0` = before; pc-hand `SLEEVE_RIM`): the sleeve's warm rim along its upper edge in S7a LEVERS and S7b OFF (232.5-236) (its
 *  strength: higher = a brighter rim; 0 = none). Set every frame: the shot's value in it, 0 elsewhere */
const SLEEVE_RIM_S7 = { S7a: 0.12, S7b: 0.12 };
/** S7b: the same on the OFF lever (the amber lamps turned the skin a saturated orange-red; offset from the lever's pivot) */
const FILL_B = { colour: 0xdfe6ff, level: 0.05, at: V(0.05, 0.42, 0.28) };
/** S7b: the AI twin's glowing face as a soft area light (on the desk, the lever and the hand); it dies with the AI */
const AI_GLOW = { colour: 0xa9bcff, level: 0.6, w: 0.78, h: 0.95 };
/** …it comes down onto the handle from HOOK_ABOVE (m) over its last HOOK_SEAT s, then the fingers close */
const HOOK_ABOVE = 0.012;
const HOOK_SEAT = 0.2;
/** S7b: the hand's way in starts this long after "out" (before the cut: it is already travelling when the shot opens)
 *  and eases in with a quick start and a long soft landing (kit/motion easeIO powers) (mv-14: it started at the cut and
 *  crossed half a metre in 0.6 s) */
const HOOK_IN_FROM = -0.1;
const HOOK_IN_EASE = [1.5, 2.8];
/** the organism surges to full over this after "grown" */
const GROW_DUR = 0.95;
/** S1 in 9:16, the frame on the REACTOR panel's two lower rows where the slips land: `x` its centre right of the
 *  panel's (m), `w` its width (m). Sweep 10 round 4: at 0.17 and 0.6 the left edge cut the curses' names ("EEDS
 *  ITSELF", "MPLICATIONS", "ROW MARGINS"); a little wider and further left, the names are whole and the slips still
 *  fit on the right. `&fix11=0` = before */
/** Sweep 10 round 8 (`&edge13=0` = before): at 0.115 and 0.68 the names were whole, but the lit tile row under them
 *  read "HINK / CAN'T PLAN / CAN'T LIE" (CAN'T THINK cut by the left edge, the brightest thing in the frame for two
 *  lines). The tiles span 0.74 m and the slips reach 0.42 m right of the panel's centre, so the frame that holds both
 *  whole is nearly the panel's width: `S1_ROWS_P13` */
const S1_ROWS_P13 = { x: 0.025, w: 0.86 };
const S1_ROWS_P = flag10('edge13') ? S1_ROWS_P13 : flag10('fix11') ? { x: 0.115, w: 0.68 } : { x: 0.17, w: 0.6 };
/** the AI lamp close-ups (S3a, S4a, S5a, S6a): the camera's offset from the lamp (m), where it aims along the row
 *  (0 = the lamp, 1 = the WORSE tile), how far below the row it aims (room for the lyric), and the lens; per aspect */
const LAMP_SHOT = {
  l: { back: V(-0.3, -0.035, 0.4), aim: 0.6, drop: -0.03, fov: 30 },
  p: { back: V(-0.42, -0.05, 0.26), aim: 0.58, drop: -0.04, fov: 46 },
};
/** the strip-chart's own lamp (A's state.chart.light) */
const CHART_LIGHT = 0.5;
/** S4b (sweep 7, lens B): the paper glowed evenly from its own lamp (CHART_LIGHT), flat. In S4b a real key over the
 *  recorder pools on the pens' row (pc-room state.chart.key, lux there; its place is pc-room's CHART_KEY), the paper
 *  falls off down the window and the rail and pens throw soft shadows on it; the glow drops to `glow` to fill */
const CHART_KEY = { lux: 1.9, glow: 0.3 };
const CHART_GRADE = { bloom: 0.12, halation: 0.06, contrast: 1.18 };
/** where the read-along sits in the lamp close-ups (share of the frame height): between two rows of the panel */
const LAMP_LYRIC = { l: 0.64, p: 0.57 };
/** the lamp close-ups' slow drift (m) runs over the whole shot; a shot shorter than this drifts that much less, so
 *  every lamp shot moves at the same calm speed (mv7-14: S3a's 0.6 s shot rushed it and stopped on a corner) */
const LAMP_DRIFT_DUR = 1.0;
/** the shot after each lamp close-up (S3b, S4b, S5b, S6b) keeps the lamp's `clearFirst` (kit: on the label the next
 *  line swaps in place and the strip eases once) for this long (s) after the cut, until the question has gone and the
 *  strip has settled; then the shot's own look. Without it the cut re-stacked the question above the new line and the
 *  strip jumped in one frame (201.5: 117 -> 260 px tall); the swap's ease is done ~0.3 s in, and no other hand-off in
 *  these shots comes sooner than 2.6 s after the cut (L8 into L9 in S4b; mv7-14, kit box probe) */
const LAMP_CLEAR_HOLD = 0.8;
const AFTER_LAMP: ShotId[] = ['S3b', 'S4b', 'S5b', 'S6b'];
/** …and the shot before each (S2, S3b, S4b, S5b) takes it this long (s) before the cut into the lamp, so the question
 *  swaps in on the label there instead of stacking under the line before and the strip dropping a row at the cut
 *  (204.4: 260 -> 183 px; 200.87: 190 -> 113). The question draws ~0.4 s before the cut; no other hand-off is that close */
const LAMP_CLEAR_LEAD = 0.8;
const BEFORE_LAMP: ShotId[] = ['S2', 'S3b', 'S4b', 'S5b'];
/** the read-along's size in 9:16 (phone-legible) */
const LYRIC_P = 1.18;
/** …and where it sits in the 9:16 hand shots (below the BRAKE RODS and OFF plates) */
const S7_LYRIC_P = 0.9;
/** 16:9 S7a/S7b: the lyric's place; the engraved label's strip at 'low' touched the BRAKE RODS · RAISE / LOWER plate */
const S7_LYRIC_L = 0.9;
/** the grade: the dark room's exposure and the emergency amber's weight */
const EXPOSURE = 1.25;

interface St {
  T: V3Times;
  /** B's set: A's room with THE GAUGE and the AI MIND twin in their slots, on the film-wide gauge timeline */
  set: PcSet;
  room: PcRoom;
  chart: Chart;
  marks: ChartMarks;
  spec: Specimen;
  slips: Slips;
  plans: Plans;
  hand: PcHand;
  /** the hook's wrist position in the OFF lever's frame and its pose, every gripping finger seated (solved once) */
  hook: THREE.Vector3;
  hookPose: HandPose;
  /** S7b: the open hand on its way in, its thumb held clear of the handle (v3-hand solveReach) */
  reachPose: HandPose;
  knob: THREE.Vector3;
  knobPose: HandPose;
  /** helpers for the contact QA: the OFF handle's frame */
  handleObj: THREE.Object3D;
  /** S7b: the AI twin's face as an area light */
  glow: THREE.RectAreaLight;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3a' | 'S3b' | 'S4a' | 'S4b' | 'S5a' | 'S5b' | 'S6a' | 'S6b' | 'S6c' | 'S7a' | 'S7b';
function shotAt(T: V3Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', -1e9],
    ['S2', T.l4 - 0.06],
    ['S3a', T.speed - 0.08],
    ['S3b', T.l6 - 0.05],
    ['S4a', T.margins - 0.08],
    ['S4b', T.l8 - 0.1],
    ['S5a', T.feeds - 0.08],
    ['S5b', T.l14 - 0.06],
    ['S6a', T.complications - 0.08],
    ['S6b', T.l17 - 0.06],
    ['S6c', T.l19 - 0.06],
    ['S7a', T.l20 - 0.06],
    ['S7b', T.out + 0.42],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: i === 0 ? T.start : cuts[i][1], b: cuts[i + 1]?.[1] ?? T.l20End + 0.3 };
}

/** the AI lamp index for each curse word, and its time */
const curseTimes = (T: V3Times) => [T.speed, T.margins, T.feeds, T.complications];

// ---------------------------------------------------------------- the room's state (pure in t)
function roomState(t: number, T: V3Times, ft: number): RoomState {
  const em = softStrike(t, T.start + EMERGENCY_AT, EMERGENCY_STRIKE);
  const lampUp = (t0: number) => clamp01((t - t0) / LAMP_RISE);
  // strange: the AI's lamps stutter (deterministic), from "acting" until OFF
  const strange = seg(t, T.acting - 0.1, T.acting + 0.2) * (t < T.shut ? 1 : 0);
  const stutter = (k: number) => {
    const n = hash(Math.floor(t * 14) * 3.1 + k * 7.7);
    return 1 - strange * (n > 0.72 ? 0.85 : n > 0.5 ? 0.35 : 0);
  };
  // OFF: the lever goes down on "Shut"; the AI dies on "down"
  const offP = offThrow(t, T);
  const dead = 1 - aiDead(t, T);
  const cur = curseTimes(T);
  const aiPow = (t < T.l4 ? 0 : clamp01((t - T.l4) / POWER_RISE) * (0.75 + 0.25 * flickerOn(t, T.l4, 3))) * dead;
  return {
    lights: 0,
    tubes: 0,
    emergency: em,
    ...(PANEL_POOL.on && ft < T.speed - 0.08 ? { emergencyEach: [1, 1, PANEL_POOL.front] } : {}),
    alarm: 0,
    needles: 0,
    lamps: 0,
    reactor: {
      lamps: [0, 1, 2, 3].map((k) => em * (0.92 + 0.02 * Math.sin(t * 0.7)) * (PANEL_POOL.on && ft < T.speed - 0.08 ? PANEL_POOL.trim[k] : 1)),
      extraPhrases: REACTOR_TILES_OFF.on && ft >= REACTOR_TILES_OFF.cut(T) ? 0 : 3 * 0 + clamp01((t - T.think) / PHRASE_RISE) + clamp01((t - T.plan) / PHRASE_RISE) + clamp01((t - T.lie) / PHRASE_RISE),
      power: em,
    },
    ai: {
      slide: 1,
      power: aiPow,
      lamps: cur.map((tc, k) => AI_LAMP * lampUp(tc + LAMP_LAG) * stutter(k) * dead),
      worse: cur.map((tc, k) => clamp01((t - (tc + WORSE_LAG)) / 0.06) * (0.8 + 0.2 * stutter(k + 4)) * dead),
      extraPhrases: (clamp01((t - T.ai) / PHRASE_RISE) + clamp01((t - (T.ai + 0.36)) / PHRASE_RISE) + clamp01((t - T.both) / PHRASE_RISE)) * dead,
      stamp: 0,
    },
    levers: 0,
    off: offP,
    crt: { power: ft >= T.l6 - 0.5 && ft < T.margins ? 1 : 0.0, gain: 1.7 },
    chart: { light: CHART_LIGHT },
    specimen: minJerk(seg(t, T.l17 - 0.2, T.built + 0.25)),
    gaugeLight: 0,
  } as RoomState;
}

/** OFF's throw (0 up … 1 down): starts on "Shut", home just before "down" */
const offThrow = (t: number, T: V3Times) =>
  THROW12.on ? 0.5 - 0.5 * Math.cos(Math.PI * seg(t, T.shut - THROW12.lead, T.down + THROW12.past)) : minJerk(seg(t, T.shut - THROW_LEAD, T.down - 0.02));
/** the AI's death (0 alive … 1 dark): on "down" */
const aiDead = (t: number, T: V3Times) => seg(t, T.down - 0.02, T.down - 0.02 + AI_DIE);

/** the grown mind in the window (pure in t): small when the shutter rises, it surges on "grown"; it stutters from
 *  "acting"; it dies with the AI on "down" */
function specState(t: number, T: V3Times) {
  return {
    grow: 0.2 + 0.22 * seg(t, T.l17, T.grown) + 0.58 * minJerk(seg(t, T.grown - 0.12, T.grown + GROW_DUR)),
    glow: seg(t, T.l17 - 0.25, T.l17 + 0.35),
    strange: seg(t, T.acting - 0.12, T.acting + 0.12) * (t < T.shut ? 1 : 0),
    dead: aiDead(t, T),
  };
}

// ---------------------------------------------------------------- the hand (S7a levers, S7b OFF)
/** the hand's low-pass (s each side; kit/hand-motion): nothing changes within a frame, whatever the stretches below do at their joins */
const HAND_SMOOTH = 0.05;
function lowPassed(t: number, f: (t: number) => { M: THREE.Matrix4; P: HandPose }) {
  const v = new THREE.Vector3();
  const pv = bellN(t, (s) => {
    const r = f(s);
    return [...v.setFromMatrixPosition(r.M).toArray(), ...poseVec(r.P)];
  }, HAND_SMOOTH, 7);
  const q = bellQ(t, (s) => new THREE.Quaternion().setFromRotationMatrix(f(s).M), HAND_SMOOTH, 7);
  return { M: new THREE.Matrix4().compose(new THREE.Vector3(pv[0], pv[1], pv[2]), q, new THREE.Vector3(1, 1, 1)), P: vecPose(pv.slice(3)) };
}

function poseHand(st: St, t: number, sh: ShotId) {
  const { room, T, hand } = st;
  hand.arm.setRim(sh === 'S7a' || sh === 'S7b' ? SLEEVE_RIM_S7[sh] : 0);
  if (sh !== 'S7a' && sh !== 'S7b') {
    hand.hide();
    return;
  }
  const n = room.deskNormal();
  if (sh === 'S7a') {
    // brake-rod lever LEVER_K: the hand comes in from the operator's side, open, settles onto the knob and closes round
    // it (KNOB_GRIP), then opens and draws back (LEVER_HOLD): it lets the brake rods be
    const pivot = room.anchor(`lever${LEVER_K}`);
    const state = (t: number) => {
    const seat = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(deskBasis(n)).multiply(new THREE.Matrix4().makeTranslation(st.knob.x, st.knob.y, st.knob.z)).multiply(knobBasis(HAND_YAW));
    const seatP = new THREE.Vector3(), qSeat = new THREE.Quaternion();
    seat.decompose(seatP, qSeat, new THREE.Vector3());
    const t0 = T.dont - LEVER_IN.from, t1 = T.brake + LEVER_IN.land;
    const inAt = (tt: number) => easeIO(seg(tt, t0, t1 - KNOB_GRIP.seat), LEVER_IN.ease[0], LEVER_IN.ease[1]);
    const inU = inAt(t);
    const down = minJerk(seg(t, t1 - KNOB_GRIP.seat, t1));
    const outU = minJerk(seg(t, T.out - LEVER_HOLD.outLead, T.out - LEVER_HOLD.outLead + LEVER_HOLD.outDur));
    // the hand's speed along the reach (0 … 1 of its peak): the fingers trail by LEVER_IN.lag at the peak
    const h = 1 / 240, vPeak = (0.5 * LEVER_IN.ease[0]) / (LEVER_IN.ease[0] / (LEVER_IN.ease[0] + LEVER_IN.ease[1]));
    const speed = clamp01(((inAt(t + h) - inAt(t - h)) / (2 * h)) * (t1 - KNOB_GRIP.seat - t0) / vPeak);
    const q = qSeat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), LEVER_IN.lag * speed));
    // the grip closes once it is seated, and opens before "out"
    const close = minJerk(seg(t, t1 + KNOB_GRIP.close[0], T.rods + KNOB_GRIP.close[1])) * (1 - minJerk(seg(t, T.out - LEVER_HOLD.openLead, T.out + 0.12)));
    const arriving = mixPose(POSES.open, POSES.hover, KNOB_GRIP.arrive * inU * (1 - down) * (1 - outU));
    const P = mixPose(arriving, st.knobPose, close);
    // the wrist: arriving from the operator over an arc to just above its grip, carried a little past by its weight
    // and back, down onto the knob; leaving up and back toward the operator
    const goal = seatP.clone().addScaledVector(n, KNOB_GRIP.above);
    const from = goal.clone().addScaledVector(ARM_A.clone().normalize(), LEVER_IN.dist);
    const ctrl = from.clone().lerp(goal, 0.5).addScaledVector(n, LEVER_IN.arc * 2);
    const path = from.clone().multiplyScalar((1 - inU) * (1 - inU)).addScaledVector(ctrl, 2 * inU * (1 - inU)).addScaledVector(goal, inU * inU);
    const sv = seg(t, t1 - KNOB_GRIP.seat - LEVER_IN.settle.dur * 0.4, t1 - KNOB_GRIP.seat + LEVER_IN.settle.dur * 0.6);
    const past = goal.clone().sub(from).normalize().multiplyScalar(LEVER_IN.settle.amp * Math.sin(Math.PI * sv) ** 2);
    const away = goal.clone().addScaledVector(n, LEVER_HOLD.up).add(LEVER_HOLD.back);
    const p = path.add(past).addScaledVector(n, -KNOB_GRIP.above * down).lerp(away, outU);
    return { M: new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)), P };
    };
    const S = lowPassed(t, state);
    hand.arm.shoulder = SHOULDER_A;
    hand.pose(S.P, S.M, ARM_A);
    hand.fill(room.anchor(`leverTip${LEVER_K}`).add(FILL_A.at), FILL_A.colour, FILL_A.level);
    // the gripping fingers and the thumb may touch the knob (its box's corners stand 1.2 cm proud of the ball); no part
    // of the hand touches any other knob
    contactCheck('v3 levers', t, () => hand.spheres(), () => leverBoxes(room), {
      tol: 0.0005,
      allow: [{ box: `lever${LEVER_K}`, parts: ['index.', 'middle.', 'ring.', 'pinky.', 'thumb.'], depth: 0.008 }],
    });
    return;
  }
  // S7b: the hand comes in along the arm, open, to just over the OFF handle, settles onto it, closes round it (only
  // once seated, so no finger sweeps through the handle), then rides the lever as it is thrown
  const deskPt = room.deskPoint(RM.at.curses, 0.5, 0);
  const arrive = T.shut - HOOK_ARRIVE;
  const stateB = (t: number) => {
  const offP = offThrow(t, T);
  const L = leverMatrix(deskPt, n, offP);
  const u = easeIO(seg(t, T.out + HOOK_IN_FROM, arrive - HOOK_SEAT), HOOK_IN_EASE[0], HOOK_IN_EASE[1]);
  const down = minJerk(seg(t, arrive - HOOK_SEAT, arrive - 0.03));
  const P = mixPose(st.reachPose, st.hookPose, minJerk(seg(t, arrive - 0.06, arrive + 0.08)));
  const seat = L.clone().multiply(new THREE.Matrix4().makeTranslation(st.hook.x, st.hook.y + HOOK_ABOVE * (1 - down), st.hook.z)).multiply(HOOK_BASIS);
  const armB = ARM_B.clone().normalize();
  // the way in: from the operator's side along the arm, but level or a little above the handle (never from below:
  // the open fingers would sweep through it), then down onto it
  const way = V(armB.x, Math.max(armB.y, 0) + 0.12, armB.z).multiplyScalar(HOOK_FROM * (1 - u));
  return { M: new THREE.Matrix4().makeTranslation(way.x, way.y, way.z).multiply(seat), P };
  };
  const SB = lowPassed(t, stateB);
  const M = SB.M, P = SB.P;
  const offP = offThrow(t, T);
  const L = leverMatrix(deskPt, n, offP);
  const armB = ARM_B.clone().normalize();
  // the forearm: from the operator, following the lever's tilt by ARM_FOLLOW (the wrist bends for the rest)
  const back = V(-1, 0, 0).transformDirection(M);
  let arm = armB.clone().lerp(back, ARM_FOLLOW * offP).normalize();
  hand.arm.shoulder = SHOULDER_B;
  if (ARM_B_ANCHORED) {
    // the anchored arm (ARM_B_IK): shoulder fixed, the elbow solved between it and the wrist, hanging toward the pole
    const seat0 = leverMatrix(deskPt, n, 0).multiply(new THREE.Matrix4().makeTranslation(st.hook.x, st.hook.y, st.hook.z)).multiply(HOOK_BASIS);
    const S = new THREE.Vector3().setFromMatrixPosition(seat0).add(ARM_B_IK.at);
    const W = new THREE.Vector3().setFromMatrixPosition(M);
    const ws = S.clone().sub(W);
    const F = ARM.forearm, U = ARM_B_IK.upper;
    const d = Math.min(F + U - 0.004, Math.max(Math.abs(F - U) + 0.004, ws.length()));
    ws.normalize();
    const cosA = Math.min(1, Math.max(-1, (F * F + d * d - U * U) / (2 * F * d)));
    const pole = ARM_B_IK.pole.clone().addScaledVector(ws, -ARM_B_IK.pole.dot(ws)).normalize();
    arm = ws.clone().multiplyScalar(cosA).addScaledVector(pole, Math.sqrt(1 - cosA * cosA)).normalize();
    hand.arm.shoulder = S.clone().sub(W.clone().addScaledVector(arm, F)).normalize().multiplyScalar(ARM_B_IK.drawn);
  }
  hand.pose(P, M, arm);
  hand.fill(deskPt.clone().add(FILL_B.at), FILL_B.colour, FILL_B.level);
  st.handleObj.matrix.copy(L);
  st.handleObj.matrixWorldNeedsUpdate = true;
  const H = OFF_LEVER.handle;
  contactCheck('v3 off', t, () => hand.spheres(), (): Box[] => [boxOf(st.handleObj, { x: H.w, y: H.h, z: H.d }, 'off-handle', { x: 0, y: H.y, z: 0 })], {
    tol: 0.0005,
    allow: [{ box: 'off-handle', parts: ['index.', 'middle.', 'ring.', 'pinky.'], depth: 0.002 }],
  });
}

/** the brake-rod levers' knobs as boxes (contact QA: the hovering hand must not touch them) */
function leverBoxes(room: PcRoom): Box[] {
  const out: Box[] = [];
  for (let k = 0; k < 8; k++) {
    const c = room.anchor(`leverTip${k}`);
    out.push({ name: `lever${k}`, center: c, axes: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], half: V(0.016, 0.016, 0.016) });
  }
  return out;
}

// ---------------------------------------------------------------- cameras
interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  aperture: number;
  focus?: number;
}
function mixV(a: View, b: View, u: number): View {
  return { pos: a.pos.clone().lerp(b.pos, u), target: a.target.clone().lerp(b.target, u), fov: a.fov + (b.fov - a.fov) * u, aperture: a.aperture + (b.aperture - a.aperture) * u };
}
/** a framing from A's room, as a View */
function fr(room: PcRoom, cin: Cinema, name: string, ap = AP_ROOM): View {
  const f = room.framing(name, cin.W / cin.H);
  return { pos: f.pos, target: f.target, fov: f.fov, aperture: ap };
}
/** frame a w × h region centred at c (on the face plane, seen from dir), leaving `low` of the frame for the lyrics */
function frameAt(cin: Cinema, c: THREE.Vector3, w: number, h: number, dir: THREE.Vector3, fov: number, low = 0.18, ap = AP_ROOM): View {
  const aspect = cin.W / cin.H;
  const tv = Math.tan((fov * Math.PI) / 360);
  const d = Math.max(h / 2 / (tv * (1 - low)), w / 2 / (tv * aspect));
  const D = dir.clone().normalize();
  const target = c.clone().add(V(0, -low * d * tv, 0));
  return { pos: target.clone().addScaledVector(D, d), target, fov, aperture: ap };
}

/** S4b: where a row of the chart's canvas stands in the frame at t (0 the frame's top, 1 its foot), through the shot's
 *  own camera: the chart fades its notes out as they near the read-along's plate (v3-chart.ts NOTE_CLEAR) */
function chartScreenY(ctx: SectionCtx, st: St, t: number): (canvasY: number) => number {
  const v = camera(ctx, st, { t, frameT: t } as SubFrame);
  const c = st.room.anchor('chart');
  const C = RM.chart;
  const fwd = v.target.clone().sub(v.pos).normalize();
  const right = fwd.clone().cross(V(0, 1, 0)).normalize();
  const up = right.clone().cross(fwd);
  const tv = Math.tan((v.fov * Math.PI) / 360);
  return (canvasY) => {
    const d = V(c.x, c.y + C.h / 2 - (canvasY / CHART.H) * C.h, c.z).sub(v.pos);
    return 0.5 - (0.5 * d.dot(up)) / (d.dot(fwd) * tv);
  };
}

function camera(ctx: SectionCtx, st: St, sub: SubFrame): View {
  const { cin } = ctx;
  const { room, T } = st;
  const t = sub.t;
  const P = cin.portrait;
  const sh = shotAt(T, sub.frameT);
  const u = seg(t, sh.a, sh.b);
  const front = V(0, 0.05, 1);
  switch (sh.s) {
    case 'S1': {
      // L1: the whole REACTOR panel (its tile lights phrase by phrase at the foot); L2–L3: in to the two lower rows,
      // where the typed slips land in the empty column beside FEEDS ITSELF and COMPLICATIONS
      const c = room.anchor('curses');
      const r2 = room.anchor('curseLamp2'), r3 = room.anchor('curseLamp3');
      const whole = frameAt(cin, c.clone().add(V(0.0, P ? 0.02 : -0.04, 0)), P ? 0.92 : 1.05, P ? 1.05 : 1.18, V(-0.14, 0.05, 1), P ? 40 : 30, P ? 0.14 : 0.17);
      const rows = frameAt(cin, V(c.x + (P ? S1_ROWS_P.x : 0.08), (r2.y + r3.y) / 2 + 0.035, 0.12), P ? S1_ROWS_P.w : 0.86, 0.36, V(0.1, 0.03, 1), P ? 40 : 30, 0.2);
      // held on the whole panel, then ONE slow move in to the rows, then held (mv-14: linear creeps before and after
      // the move and a handheld wobble throughout)
      return mixV(whole, rows, minJerk(seg(t, T.l1End - S1_MOVE[0], T.l2 + S1_MOVE[1])));
    }
    case 'S2': {
      // across to the AI twin while it powers up
      const a = P ? frameAt(cin, room.anchor('cursesAI').add(V(-0.45, 0, 0)), 0.95, 1.2, V(0.2, 0.05, 1), 44, 0.16) : frameAt(cin, room.anchor('cursesBoth'), 2.1, 1.25, V(0.15, 0.05, 1), 32, 0.18);
      const b = frameAt(cin, room.anchor('cursesAI').add(V(P && S2_REST_P.on ? S2_REST_P.dx : 0, -0.02, 0)), 1.05, 1.15, V(0.08, 0.04, 1), P ? 40 : 30, 0.18);
      return mixV(a, b, minJerk(seg(t, T.l4, T.check)));
    }
    case 'S3a':
    case 'S4a':
    case 'S5a':
    case 'S6a': {
      // one row of the AI twin seen along its length from the left: the lamp big in front, its engraved name, the
      // WORSE tile at the back; focus racks from the lamp (on the word) to the tile (when it clunks on)
      const k = { S3a: 0, S4a: 1, S5a: 2, S6a: 3 }[sh.s];
      const tc = curseTimes(T)[k];
      const lamp = room.anchor(`aiLamp${k}`);
      const worse = room.anchor(`aiWorse${k}`);
      const D = LAMP_SHOT[P ? 'p' : 'l'];
      const drift = minJerk(seg(t, sh.a, sh.b)) * Math.min(1, (sh.b - sh.a) / LAMP_DRIFT_DUR);
      const pos = lamp.clone().add(V(D.back.x - 0.03 * drift, D.back.y + 0.012 * drift, D.back.z - 0.05 * drift));
      const target = lamp.clone().lerp(worse, D.aim).add(V(0, D.drop, -0.03));
      const fLamp = pos.distanceTo(lamp), fWorse = pos.distanceTo(worse);
      const rack = minJerk(seg(t, tc + WORSE_LAG - 0.12, tc + WORSE_LAG + 0.18));
      return { pos, target, fov: D.fov, aperture: AP_MACRO * 1.2, focus: fLamp + (fWorse - fLamp) * rack };
    }
    case 'S3b': {
      const v = frameAt(cin, room.anchor('crt'), 0.74, 0.58, V(0.1, 0.02, 1), P ? 40 : 30, P ? 0.24 : 0.16, AP_MACRO * 2);
      v.pos.addScaledVector(v.target.clone().sub(v.pos).normalize(), 0.08 * minJerk(u));
      return v;
    }
    case 'S4b': {
      // the chart: tilt up the long flat line from the bottom of the window to the pens, hold through the climb,
      // then pull back to the whole window for the grease-pencil marks
      const c = room.anchor('chart');
      const C = RM.chart;
      const penY = c.y + C.h / 2 - C.h * C.penRow;
      const fov = P ? 40 : 30;
      const dir = V(0.08, 0.04, 1);
      const bottom = frameAt(cin, V(c.x - (P ? 0 : 0.02), c.y - C.h * (P ? 0.32 : 0.24), 0.03), P ? 0.42 : 0.3, 0.24, dir, fov, 0.2, AP_MACRO);
      const pens = frameAt(cin, V(c.x - 0.03 + (P ? PENS_P.dx : 0), penY - 0.035 + (P ? PENS_P.dy : 0), 0.03), P ? PENS_P.w : 0.36, 0.3, dir, fov, 0.22, AP_MACRO);
      const climb = frameAt(cin, V(c.x + 0.01, penY - 0.045, 0.03), P ? 0.44 : 0.44, 0.34, dir, fov, 0.22, AP_MACRO);
      const whole = P
        ? frameAt(cin, V(c.x + CHART_FAR_P.dx, c.y + C.h * CHART_FAR_P.dy, 0.03), C.w * CHART_FAR_P.w, C.h * 0.6, V(0.04, 0.03, 1), fov, 0.22, AP_MACRO)
        : frameAt(cin, V(c.x, c.y + C.h * CHART_FAR_DY, 0.03), C.w * CHART_FAR_PAD, C.h * 0.6, V(0.04, 0.03, 1), fov, 0.18, AP_MACRO);
      void CHART_NEAR;
      if (t < T.by + 0.1) return mixV(bottom, pens, minJerk(seg(t, T.l8 - 0.1, T.by + 0.1)));
      if (t < T.l11) return mixV(pens, climb, minJerk(seg(t, T.farms - 0.2, T.skies + 0.2)));
      return mixV(climb, whole, minJerk(seg(t, T.l11 - 0.05, T.mind + 0.1)));
    }
    case 'S5b': {
      // the blueprints on the desk, from the operator's side: close on AI No. 1 drawing; on "and that one" pull
      // back and across to AI No. 2 (twice the size) drawing on its bigger sheet
      const s1 = st.plans.anchor('sheet1'), s2 = st.plans.anchor('sheet2');
      const n = room.deskNormal();
      const up = n.clone().multiplyScalar(P ? 0.62 : 0.5).add(V(0, 0.08, P ? 0.36 : 0.3));
      const near = { pos: s1.clone().add(up.clone().multiplyScalar(PLANS_CAM.near)).add(V(-0.04, 0, 0.02)), target: s1.clone().add(PLANS_CAM.nearAim), fov: P ? 46 : 34, aperture: AP_MACRO };
      const mid = s1.clone().lerp(s2, P ? 0.82 : 0.55);
      const far = { pos: mid.clone().add(up.clone().multiplyScalar(P ? PLANS_CAM.farP : PLANS_CAM.far)).add(V(0, 0.05, 0.05)), target: mid.clone().add(P ? PLANS_CAM.farAimP : PLANS_CAM.farAim), fov: P ? 50 : 36, aperture: AP_MACRO };
      const pull = P ? PLANS_PULL_P : PLANS_PULL;
      const u = seg(t, T.l15 - pull[0], T.smarter15 + pull[1]);
      return mixV(near, far, P ? cruise(u, PLANS_EASE_P) : minJerk(u));
    }
    case 'S6b': {
      // the window: the shutter rises; in to the museum label on "piece by piece" (WIRING DIAGRAM: NONE); up the
      // organism as it surges on "grown"; then the whole specimen, label and all, for "billions of numbers"
      const c = room.anchor('specimen');
      const card = st.spec.world('card');
      const crown = st.spec.world('crown');
      const fov = P ? 40 : 30;
      const win = frameAt(cin, c.clone().add(V(-0.04, 0.0, 0)), SPEC_WIN[P ? 'p' : 'l'][0], SPEC_WIN[P ? 'p' : 'l'][1], V(-0.14, 0.03, 1), fov, 0.18, AP_MACRO * 2);
      // (9:16: closer, and riding high, so the big INSPECTION WINDOW plate under the window is off the frame's foot, not a cut-off
      // word under the label for 2 s: SPEC_LAB_P)
      const lab = P
        ? frameAt(cin, card.clone().add(V(SPEC_LAB_P.x, SPEC_LAB_P.y, 0)), SPEC_LAB_P.w, 0.22, V(0.12, 0.08, 1), fov, 0.2, AP_MACRO * 1.2)
        : frameAt(cin, card.clone().add(V(0.07, 0.03, 0)), 0.36, 0.22, V(0.12, 0.08, 1), fov, 0.2, AP_MACRO * 1.2);
      const tall = frameAt(cin, crown.clone().add(V(0, -0.04, 0)), 0.6, 0.62, V(-0.05, 0.02, 1), fov, 0.16, AP_MACRO * 1.6);
      // (9:16: the window's own frame, the plate whole above the label; it ended with NDOW sticking out from behind the label)
      const all = P
        ? frameAt(cin, c.clone().add(V(-0.03, 0.0, 0)), SPEC_WIN.p[0], SPEC_WIN.p[1], V(-0.08, 0.02, 1), fov, 0.18, AP_MACRO * 1.6)
        : frameAt(cin, c.clone().add(V(-0.02, -0.02, 0)), 0.66, 0.66, V(-0.08, 0.02, 1), fov, 0.16, AP_MACRO * 1.6);
      // the window held still as it lights; a cut in to the label on "piece by piece" (WIRING DIAGRAM: NONE), held; then
      // one slow pull back to the whole specimen as it surges on "grown", held for "nobody can read" (mv-14: a whip in
      // to the label and three moves in the shot; mv-cam-c: an in-and-out bounce). The cut is picked on the frame time
      void tall;
      if (sub.frameT < T.piece1 - SPEC_CUT) return win;
      const B = P ? SPEC_MOVES.backP : SPEC_MOVES.back;
      return mixV(lab, all, minJerk(seg(t, T.grown - B[0], T.nobody18 + B[1])));
    }
    case 'S6c': {
      const c = room.anchor('cursesAI').lerp(room.anchor('specimen'), 0.5);
      // held still: the lamps stutter and the mind twitches inside the frame (mv-14: a handheld wobble grew on "strange")
      return frameAt(cin, c, 2.0, 1.1, V(0.25, 0.05, 1), P ? 44 : 32, 0.18);
    }
    case 'S7a': {
      // along the row of brake-rod levers from the left: the hand comes in from the operator's side, hovers over one
      // knob as if to pull it, and goes away
      const k = room.anchor(`leverTip${LEVER_K}`);
      const D = camTrial(S7A_CAM[P ? 'p' : 'l']);
      const drift = minJerk(seg(t, sh.a, sh.b)) * Math.min(1, (sh.b - sh.a) / LAMP_DRIFT_DUR);
      return { pos: k.clone().add(D.pos).add(V(0.03 * drift, 0, 0)), target: k.clone().add(D.aim), fov: D.fov, aperture: AP_MACRO * 1.5 };
    }
    case 'S7b': {
      // one held frame (S7B_CAM): the hand comes in, hooks OFF, throws it on "Shut"; the AI goes dark on "down"
      const off = room.anchor('offAxis');
      const D = camTrial(P ? S7B_CAM.p : ARM_B_ANCHORED ? S7B_CAM.l : S7B_CAM_WIDE_L);
      const pos = off.clone().add(D.pos);
      return { pos, target: off.clone().add(D.aim), fov: D.fov, aperture: AP_OFF, focus: pos.distanceTo(off) };
    }
  }
  return fr(room, cin, 'wide');
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    await fontsReady();
    const T = v3Times(ctx);
    const set = await buildSet(ctx);
    const room = set.room;
    const chart = new Chart();
    room.chart.setCanvas(chart.canvas);
    // a bigger canvas than A's: drop the texture's GPU storage so it re-uploads at the new size
    room.chart.texture.dispose();
    const marks = new ChartMarks();
    const ca = room.anchor('chart');
    marks.mesh.position.set(ca.x, ca.y, 0.0395);
    ctx.group.add(marks.mesh);
    const spec = new Specimen(ctx.cin);
    room.slots.specimen.add(spec.group);
    const slips = new Slips(ctx.cin, { curses: room.anchor('curses'), rows: [room.anchor('curseLamp2'), room.anchor('curseLamp3')] });
    ctx.group.add(slips.group);
    const plans = new Plans(ctx.cin);
    const dn = room.deskNormal();
    plans.group.position.copy(room.deskPoint(PLANS_AT, 0.5, 0));
    plans.group.quaternion.setFromRotationMatrix(deskBasis(dn));
    ctx.group.add(plans.group);
    const hand = await PcHand.create(ctx.cin);
    ctx.group.add(hand.group);
    // the OFF switch's legend, big enough to read in the hand shot (over A's small plate)
    const legend = offPlate(SHARED.room.off, V3.off.power);
    legend.position.copy(room.deskPoint(RM.at.curses, OFF_PLATE.s, OFF_PLATE.lift));
    legend.quaternion.setFromRotationMatrix(deskBasis(dn));
    ctx.group.add(legend);
    const handleObj = new THREE.Object3D();
    handleObj.matrixAutoUpdate = false;
    ctx.group.add(handleObj);
    // my own heroes take the room's light (A's adopt: env reflection scaled with the hall, shadows)
    for (const o of [spec.group, slips.group, plans.group, hand.group, legend]) room.adopt(o);
    const hk = solveHook(POSES.hook);
    const kn = solveKnob(POSES.hook, HAND_YAW);
    const glow = new THREE.RectAreaLight(AI_GLOW.colour, 0, AI_GLOW.w, AI_GLOW.h);
    // the AI twin in place (its anchor follows the slide state, which isn't set yet): x at rest, centred on its face
    const aiC = V(RM.at.cursesAI, RM.board.faceY1 + 0.02 - 0.55, 0.16);
    glow.position.copy(aiC);
    glow.lookAt(aiC.x, aiC.y, 1);
    ctx.group.add(glow);
    ST.set(ctx, { T, set, room, chart, marks, spec, slips, plans, hand, hook: hk.root, hookPose: hk.pose, reachPose: solveReach(POSES.open, hk.root, HOOK_ABOVE, hk.pose), knob: kn.root, knobPose: kn.pose, handleObj, glow });
  },
  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, room } = st;
    const sh = shotAt(T, t).s;
    if (sh === 'S3b') room.crt.draw((c, w, h) => drawRace(c, w, h, t, T));
    if (sh === 'S5b') st.plans.draw(t, T);
    if (sh === 'S4b') {
      st.chart.portrait = ctx.cin.portrait;
      st.chart.screenY = NOTE_CLEAR.on ? chartScreenY(ctx, st, t) : null;
      st.chart.draw(t, T);
      room.chart.refresh();
      st.marks.draw(t, T);
    }
    st.marks.mesh.visible = sh === 'S4b';
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, room } = st;
    const t = sub.t;
    const s = roomState(t, T, sub.frameT);
    const sh = shotAt(T, sub.frameT).s;
    st.chart.portrait = cin.portrait;
    if (sh === 'S4b') s.chart = { pens: st.chart.pens(t, T), scroll: st.chart.feed(t), light: CHART_KEY.glow, key: CHART_KEY.lux, inks: [CHART.inkBlue, CHART.inkRed] };
    st.set.update(t, s);
    st.spec.update(t, specState(t, T));
    st.slips.update(t, [T.l2 + SLIP_LAG, T.l3 + SLIP_LAG]);
    st.slips.light(SLIP_LIGHT.on && PANEL_POOL.on && sub.frameT < T.speed - 0.08 ? SLIP_LIGHT.k : 1);
    st.plans.group.visible = sh === 'S5b' || sh === 'S5a' || sh === 'S6a';
    if (st.plans.group.visible) st.plans.update(t, T);
    poseHand(st, t, sh);
    st.glow.intensity = sh === 'S7b' ? AI_GLOW.level * (s.ai?.power ?? 0) : 0;
    const v = camera(ctx, st, sub);
    cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
    cin.scene.background = new THREE.Color(PC.night);
    const g = cin.grade;
    g.exposure = EXPOSURE * (0.15 + 0.85 * seg(t, T.start, T.start + 0.4));
    g.bloom = 0.42;
    g.halation = 0.3;
    g.vignette = 0.45;
    g.grain = 0.07;
    g.lift = [0.006, 0.006, 0.008];
    // S4b: the paper is a bright sheet; the room's bloom and halation washed the inks to pink and lilac
    if (sh === 'S4b') {
      g.bloom = CHART_GRADE.bloom;
      g.halation = CHART_GRADE.halation;
      g.contrast = CHART_GRADE.contrast;
    }
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    const sh = st ? shotAt(st.T, t).s : 'S1';
    // the drafting arms and the hand move fast: a shorter shutter keeps them from smearing
    return sh === 'S5b' || sh === 'S7a' || sh === 'S7b' ? 0.3 : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    const at = st ? shotAt(st.T, t) : null;
    const sh = at?.s ?? 'S1';
    const P = ctx.cin.portrait;
    // after a lamp close-up the label keeps the lamp's clearFirst until the question has gone (LAMP_CLEAR_HOLD), and
    // takes it before the cut into one (LAMP_CLEAR_LEAD)
    const into = at && BEFORE_LAMP.includes(sh) && at.b - t <= LAMP_CLEAR_LEAD;
    const hold = at && ((AFTER_LAMP.includes(sh) && t - at.a < LAMP_CLEAR_HOLD) || into) ? { clearFirst: true } : {};
    // S4b CHART: the engineer's label like every other sung line (it was MANUAL's paper scrim, so "For millions of
    // years" drew on the lamp's label 4 frames before the cut and turned into the scrim's sans at it)
    if (sh === 'S4b') return { ...ROOM, place: P ? 0.9 : 'low', scale: P ? LYRIC_P : 1, clearFirst: true };
    // the lamp close-ups: in the dark gap between the lit row and the next one down; the question waits until the
    // previous line has risen clear (kit clearFirst), so the two never stack over the lamp
    if (sh === 'S3a' || sh === 'S4a' || sh === 'S5a' || sh === 'S6a') return { ...ROOM, place: P ? (sh === 'S3a' && S3A_LYRIC_P.on ? S3A_LYRIC_P.p : LAMP_LYRIC.p) : LAMP_LYRIC.l, scale: P ? LYRIC_P : 1, clearFirst: true };
    // the hand shots (one line across both): under the plates on the dark desk front
    if (sh === 'S7a' || sh === 'S7b') return { ...ROOM, place: P ? S7_LYRIC_P : S7_LYRIC_L, scale: P ? LYRIC_P : 1, clearFirst: true };
    return { ...ROOM, place: P ? (sh === 'S6b' ? SPEC_LAB_P.lyric : 0.84) : 'low', scale: P ? LYRIC_P : 1, clearFirst: true };
  },
};
export default section;
