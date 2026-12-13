import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { clamp01, seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { SUNG as ROOM_LOOK, layFilmLook, flag10, sceneBg, SCENE_BG } from '../look.ts';
import { V2 } from '../copy.ts';
import { PcRoom, softStrike, type RoomState } from '../../../heroes/pc-room.ts';
import { PcCore, CORE, CORE_AT, type CoreState } from '../../../heroes/pc-core.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { drawTag, type TagSpec } from './v2-art.ts';
import { Manual, PAGE } from './v2-manual.ts';
import { CURSE_CARD, CurseSpill, curseCardCam, curseCardLook, ShotLight } from './a-cam.ts';

/**
 * VERSE 2 · 115.7–145.3 (held to ≈146.2 by its last line) · CURSE THREE AND CURSE FOUR · THE CORE (builder C).
 * Storyboard: docs/storyboard-14.md › V2. Brief: docs/book/14-prompt-critical.md (curse 3: in this reactor the
 * cooling water was a brake, so boiling it off sped the reaction up; curse 4: brake rods with a speed-up tip).
 * Book: Ch. 10, NUCLEAR REACTORS (the third and fourth curses, footnote v; the rods "clever-seeming", "on paper").
 *
 * Shots (chosen by the FRAME's time; each cut lands CUT_LEAD before the line that opens the next shot):
 *   S1 LAMP3   start → W1     the curse panel; push to FEEDS ITSELF, which lights on "feeds"
 *   S2 WATER   W1 → W4        the core cutaway on its stand in the room; dolly in to the face on "water" (tag:
 *                             COOLING WATER = a brake); closer on "boils" (bubbles, the level falling);
 *                             "gone": BRAKE: GONE (red); pull back as the whole core runs hotter, sparks thickening
 *   S3 FIRE    W4 → C4        the operating manual on the desk, FIG. 3: panel 3a (sprinklers ON, a small fire),
 *                             tilt down to 3b on "switches off" (the fire, grown, has turned the valve OFF)
 *   S4 LAMP4   C4 → R1        the curse panel; push to COMPLICATIONS, which lights on "Complications"
 *   S5 RODS    R1 → T1        the core: the brake rods come down from "lower", the
 *                             sparks round them go dark; "Push them in": all the way in, and dark
 *   S6 TIP     T1 → T2        one rod close: it's lifted to show the BRAKE and, on its end, the red SPEED-UP TIP
 *                             ("tip"); on "speeds it up" the sparks round the tip flare
 *   S7 PAPER   T2 → S1        the manual, FIG. 7: PULLED OUT beside ALL THE WAY DOWN; the red APPROVED ON PAPER
 *                             stamp on "paper"; push to ALL THE WAY DOWN (✓ BRAKES EVEN HARDER) on "all the way"
 *   S8 SLAM    S1 → end       the core: slammed down on "slam" (a kick), the red tips go down first into the
 *                             bottom and the sparks round them flare
 * Words: copy.ts V2 (+ PC_CORE on the model). Word times: v2-time.ts. Tags: v2-art.ts. The manual: v2-manual.ts.
 * Edit map: ../EDIT.md (C · V2).
 */

// ---------------------------------------------------------------- tweakables (seconds; cm on the core; 0..1)
/** 16:9 S7 (FIG. 7): the lyric's left edge (frame fraction): the engraved label's strip reaches 72 px past its words, so
 *  at 0.06 it came 43 px from the frame's side; at 0.071 it keeps 64 (look.ts LABEL_ROOM) */
const S7_LYRIC_X = 0.071;
/** cuts land this long before the line that opens the next shot */
const CUT_LEAD = 0.1;
/** how long video.ts's sectionAt keeps v2 on screen after its last line (its 0.25 s hold): the cut into build */
const HANDOFF_HOLD = 0.25;
/** how much of the case's glass shows in the close core shots (0..1) */
const CLOSE_GLASS = 0.2;
/** S2: bubbles from "boils"; the water is down to WATER_LOW at "gone" + 0.2; the power climbs to S2_HOT by "still" */
const WATER_LOW = 0.08;
const S2_HOT = 2.6;
/** S2: the fuel channel the water tags point at (0..5, left to right) */
const TAG_FUEL = 2;
/** S5: the rods come down to RODS_HALF by "sparks", all the way in by "in" + 0.5; the core is dark by "dark" */
const RODS_HALF = 0.5;
/** S6: the rods lifted to this insertion (the brake in the top of the core, the red tip below it) */
const TIP_SHOW = 0.2;
/** S6: the tip's speed-up once revealed on "speeds it up" (CoreState.flare) */
const TIP_FLARE = 2.8;
/** S8: slammed to SLAM_A by "fast", then on to SLAM_B by "down" (the tips down in the bottom of the core) */
const SLAM_A = 0.32;
const SLAM_B = 0.68;
/** S8: how hard the tips speed things up round them (CoreState.flare) */
const SLAM_FLARE = 2.2;
/** the manual lies open on the desk here (room x, m; s 0..1 from the board's face to the desk's front edge) */
const MANUAL_AT = { x: 2.85, s: 0.52 };
/** S3/S7: page regions the camera frames (u, v, w, h fractions of the page; regions may run off the page, which
 *  moves the page within the frame; the frame shows the region's height, so h > 1 or v < 0 leaves desk round the
 *  page). The sung lines sit on the engraved label, low (sweep 7 pass 13: they were on MANUAL's paper scrim, so the
 *  caps turned to lowercase sans at each cut in and out), so every figure is framed above the label's band (16:9 one
 *  line, from 0.79 of the frame down; 9:16 two or three rows, from 0.73): 16:9 a = the head, the title and panel 3a
 *  (3b's top under the label), b = panel 3b, the loop and the footnote, tilting down on "switches off"; 9:16 pAll =
 *  the whole page in the top 0.69 of the frame (the label low on the desk under it), pPanels = a slow push to the page
 *  from its head down (its footnote still clear of the label). S7: l = the page right of centre (the lyric on the
 *  left), down = ALL THE WAY DOWN and its tick; 9:16 pAll = the whole page (the APPROVED ON PAPER stamp at the
 *  foot) in the top 0.66, pDown = a slow push in, drifting right toward ALL THE WAY DOWN, the stamp still above the
 *  label's three rows */
const S3_FRAMES = {
  a: { u: 0.04, v: 0.0, w: 0.92, h: 0.72 },
  /** (sweep 8: v 0.44 left the label over 3B's chain HOTTER → WATER BOILS → LESS BRAKE → HOTTER STILL, the panel's point) */
  b: { u: 0.04, v: 0.58, w: 0.92, h: 0.72 },
  pAll: { u: -0.075, v: -0.044, w: 1.15, h: 1.45 },
  pPanels: { u: -0.03, v: -0.01, w: 1.06, h: 1.36 },
};
const S7_FRAMES = {
  l: { u: -0.42, v: 0.0, w: 1.44, h: 1.0 },
  /** 16:9 can't isolate one panel of a tall page without losing the other, so it only leans in toward ALL THE WAY
   *  DOWN, keeping the page right of the lyric */
  down: { u: -0.24, v: 0.04, w: 1.34, h: 0.84 },
  pAll: { u: -0.08, v: -0.044, w: 1.16, h: 1.47 },
  pDown: { u: -0.02, v: -0.005, w: 1.1, h: 1.4 },
};
/** The shots whose label swaps one sung line for the next in place (kit clearFirst: the two never show at once, the
 *  strip keeps one line's size, its width easing once). Every v2 shot, each from its first frame (sweep 7, mv7-14
 *  passes 15 and 17): v2's lines are sung back to back (gaps 0.01-0.15 s), and the kit's default hand-off stacked two
 *  lines (four rows in 9:16, the strip growing from 169 to 301 px tall, then shrinking) across the cuts S1 -> S2
 *  (118.3-118.9), S5 -> S6 (134.27-134.87) and inside S1 ("Curse three." over "It feeds itself.", 117.43-117.9), S2,
 *  S5 and S8 (143.55-143.93), over the core's brass plate. S1's first line ("Curse three.", after v1's last line on
 *  MANUAL's scrim) arrives on time: the kit (mv7-kit7) lets a section's first panel line skip the CLEAR_FIRST wait
 *  after another section's free line (before kit7 it came in 0.2 s after "Curse" was sung, so S1 swapped only from
 *  "itself" until pass 17). To let a shot's hand-offs stack again, drop it here, and put its ends where one line sits
 *  alone and settled (probe: kit6's probe.mts, no TWO and no size step at the switch). */
const ONE_LINE: ShotId[] = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];
/** S2: the push in close on the boiling runs from BOIL_PUSH[0] before "boils" to BOIL_PUSH[1] after it (s); 9:16's close
 *  frame is a little wider (cm) so that push stays slow */
const BOIL_PUSH = [1.3, 0.5];
/** S2: the pull back out (the whole core running hotter) starts this long before "gone" (s; sweep 7: from "gone" it
 *  pulled out at 30 px a frame in 9:16, and the push in at 33 with [0.9, 0.5] above) */
const GONE_PULL = 0.45;
/** S2: the first move (the case in the room → the face) rests this long after "water" (s; sweep 7: 0.4 pushed in at
 *  28 px a frame in 16:9) */
const FACE_LAND = 0.8;
/** 9:16's close frame on the boiling: hw × hh cm around `x` (core cm; 16:9 aims at the tagged channel, 0.6 of the way
 *  out), and its own `lift` (the share of the frame the subject is raised by; 16:9 keeps 0.14); its own, longer moves
 *  to stay calm: `push` (as BOIL_PUSH), `pull` (as GONE_PULL) and the pull's end frame's lift `backLift` (16:9: 0.16).
 *  Sweep 7 (mv7-14 pass 16): the plinth's brass plate (REACTOR CORE · CUTAWAY MODEL, 56 cm wide, 20 cm in front of the
 *  face) sits whole above the label through all of S2. The close was 48 cm wide (hw 24, lift -0.03, on the channel):
 *  narrower than the plate, so it crossed the label going out of frame on the push in and again coming back on the
 *  pull back (121.4-122.0, 123.9-124.5). Now the close is 72 cm wide and centred, the whole cut face across it with the
 *  channels boiling in its middle, and lifted so the plate rides 41-45 px above the label's top all through the push,
 *  the hold and the pull; a gentler push (face 92 cm → 72) */
const BOIL_NEAR_P = { hw: 36, hh: 43, x: 0, lift: 0.16, push: [1.75, 0.5], pull: 0.6, backLift: 0.13 };
/** 9:16 S2's opening wide (the case in the room): hw cm (16:9: 70) and lift (16:9: 0.04). Sweep 7 (mv7-14 pass 16):
 *  at 70 / 0.04 the plate sat behind the label's top (its near end 160 px under it) until the move reached the face
 *  (118.6-120.3); a little wider and raised, it sits 69 px above the label, the case's top 139 px under the frame's top
 *  (was 224) */
const S2_WIDE_P = { hw: 78, lift: 0.12 };
/** S7: the push to ALL THE WAY DOWN runs from S7_PUSH[0] before "all" to S7_PUSH[1] after its "down" (s; sweep 7:
 *  [0.2, 0.2] made it a 0.9 s move, 26 px a frame in 9:16 with a hard start and stop) */
const S7_PUSH = [0.5, 0.7];
/** S3: the tilt down to panel 3b runs from S3_TILT[0] before "switches" to S3_TILT[1] after "off" (s; sweep 7 pass
 *  13: the label's band under it moved the tilt's end down to the loop and the footnote, a longer move, so [0.6, 0.4]
 *  tilted at 31 px a frame) */
const S3_TILT = [0.8, 0.65];
/** the core shots raise their subject by this fraction of the frame so the lyric band (low) falls on the stand */
const LYRIC_LIFT = 0.1;
/** 9:16 S5 RODS and S8 SLAM's opening frame (sweep 7, mv7-14 pass 14): at LYRIC_LIFT the plinth's brass plate (REACTOR
 *  CORE · CUTAWAY MODEL), receding to the right, ran its lower row under the label's top edge for seconds (129.8-134.6,
 *  141.7-143); this lift sits the whole plate on the stand above the label (16:9 keeps LYRIC_LIFT: its plate is out of
 *  frame) */
const PLATE_LIFT_P = 0.13;
/** the room's light (pc-room state, as the rest of the film): reflections from a probe of the hall itself (chrome and
 *  gloss mirror its tubes and walls) and the ceiling round each fixture lit by its tubes */
const ROOM_ENV = true;
const CEILING_GLOW = 1;
/** the cameras' lens (m of aperture: shallow focus on the model and the page) */
const APERTURE = { core: 0.0035, close: 0.0028, page: 0.0009, room: 0.002 };
/**
 * S5/S6/S8 (sweep 7, lens B): the core's key, the museum's spot on the exhibit, high on the LEFT and in front of the
 * cut face, raking across it so each rod reads round (lit left, falling off to the right, a long gleam on the red
 * enamel) and the blocks' chamfers and joints catch; the cameras see the face from the RIGHT, three-quarters, so
 * the light falls across what they see. `from`: the lamp, core cm from the face's centre (x right, y up, z out);
 * `lux` arriving at the face; the cone's half-angle (rad) and its edge's softness. Warm, like the case light. `fill`:
 * the room's even fill in these shots (pc-room state.fill; the rest of v2 keeps 1), so the exhibit sits in its own
 * light against a dimmer hall instead of the even fill flattening it.
 */
const CORE_KEY = { lux: 7, from: [-130, 35, 60] as const, angle: 0.42, penumbra: 0.9, color: '#fff0dc', fill: 0.34, hall: 0.5 };
/**
 * S5/S6/S8 (sweep 10 round 4; `&model11=0` = before): the exhibit's rim, a cool kicker low on the RIGHT and almost in
 * the plane of the cut face, opposite the warm key. The rods' shadow sides and the blocks' right chamfers take a thin
 * cool edge; the face itself takes about a tenth of it (it rakes the mill marks). `lux` on a surface that faces it;
 * `from`: the lamp, core cm from the face's centre (x right, y up, z out: keep z small or it becomes a second key).
 * S2 keeps its own light (it opens on the wide, whose rim this lamp is).
 */
const CORE_RIM = { on: flag10('model11'), lux: 2, from: [150, 26, 16] as const, angle: 0.4, penumbra: 1 };
/** S5 RODS / S8 SLAM: three-quarters from the right (yaw °, + from the right; pitch ° above), opening at [0] and
 *  easing to [1] in the shot's one slow move (they were square-on, -20 → -8 and 16 → 8: flat bars) */
const RODS_VIEW = { yaw: [30, 22], pitch: [8, 5] };
/** S2 WATER (sweep 7): the same spot on the exhibit, rising over the first move (the case in the room → the face by
 *  "water") while the room's fill eases down to CORE_KEY.fill, so the wide keeps the hall's even light and the close
 *  shots take the raking key against a dimmer hall (under the full fill, the key greyed the darks). `yaw`: the face,
 *  the push on the boiling and the pull back, all three-quarters from the right (deg; they were 14, 12, -10: the face
 *  square-on, flat strips) */
const S2_VIEW = { face: 24, near: 22, back: 18 };
/** S2's key: `lux` (CORE_KEY's lamp), aimed `aim` cm below the core's centre, on the water's lower channels, so the
 *  rods' red tips parked in the top of the core sit in the cone's soft edge (aimed at the centre, their lacquer's
 *  gleam blew out) */
const S2_KEY = { lux: 6, aim: -20, from: [-130, 70, 60] as const };
/**
 * S2's opening wide, the case in the room (sweep 10 round 3; `&wide10=0` = before): it stood in the hall's full even
 * light, a pale box, and the hall dimmed during the push. Now it is a night shift's room from the first frame: the
 * hall's tubes at `lights` and the even fill at `fill` (they were 1 and eased down to CORE_KEY's by the face; first
 * tries that dimmed them and lifted the exposure to match gave the same flat picture), the row of tubes over the floor
 * at `back` of the board's row, the pools under the fixtures at `pools` (they land on the desk and the floor by the
 * chair), the ceiling round the fixtures at `ceiling` of its glow; the museum's warm spot is on the exhibit at `key`
 * of its level from the first frame (it rose from nothing), so the model is the lit thing in a dim room; `rim`: a cool
 * light from behind the case, high over the board (`from`, core cm from the case's centre: x right, y up, z out
 * toward the room; aimed `at`), `lux` along the desk's edge and the chair's back; `exposure` × the shot's (1: the
 * practicals and the model keep their level); `spill`: the curse lamps as a practical, their warm light pooled on the
 * painted steel round them (the card shots' CurseSpill at lamp `spillLamp`, × CURSE_CARD.spill; 0 = off). pools,
 * back, ceiling, the rim and the spill ease out with the push: by the face
 * ("water" + FACE_LAND) the shot is exactly as it was.
 */
const ROOM_WIDE = {
  on: flag10('wide10'), lights: 0.5, back: 0.35, pools: 1.4, fill: 0.3, ceiling: 0.3, key: 1, exposure: 1.0,
  spill: 0.9, spillLamp: 1,
  rim: { lux: 5, color: '#a9c8ff', from: [-70, 190, -150] as const, at: [-45, -20, 0] as const, angle: 0.62, penumbra: 1 },
};
const SLAM_VIEW = { yaw: [28, 18], pitch: [9, 4] };

/** the tags on the core come up in TAG_IN s, starting TAG_LEAD s before their word, so they're there as it's sung (sweep 8:
 *  0.45 s from the word, so SPEED-UP TIP and BRAKE: GONE were half faded when their word had been and gone) */
const TAG_IN = 0.22;
const TAG_LEAD = 0.1;
/** the cut out of a curse's card (S1, S4) leads the next line's first word by this much (s): the kit's read-ahead (0.4 s)
 *  would start lifting the card's big words out of the way a few frames before the cut. Sweep 10 round 4: at 0.42 the
 *  lift still began three frames before the cut (the big words jumped up about 30 px, then 50 more, at 118.17-118.27
 *  and 129.30-129.37; the kit starts making room about 0.52 s before the next line). 0.56 cuts before it starts;
 *  `&fix11=0` = 0.42 */
const CARD_CUT_LEAD_R4 = 0.56;
/** S1 and S4, a curse's card (sweep 10 round 8; `&card13=0` = before): the curse's name comes up under "CURSE THREE." /
 *  "CURSE FOUR." at the kit's own lead (0.4 s before its first word), dim until sung, and the two swap as the name is
 *  sung. With the kit's `clearFirst` (as on the other cards) the name waited for "CURSE THREE." to clear, so "IT FEEDS
 *  ITSELF." came up 0.37 s before the cut at 118.13: a stranger got the name only from the small plate after the cut.
 *  The cuts stay where they are */
const CARD_NAME_EARLY = flag10('card13');
const CARD_CUT_LEAD = flag10('fix11') ? CARD_CUT_LEAD_R4 : 0.42;

type ShotId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8';
function shotAt(T: V2Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', -Infinity],
    ['S2', T.w1 - CARD_CUT_LEAD],
    ['S3', T.w4 - CUT_LEAD],
    ['S4', T.curse4 - CUT_LEAD],
    ['S5', T.r1 - CARD_CUT_LEAD],
    ['S6', T.t1 - CUT_LEAD],
    ['S7', T.t2 - CUT_LEAD],
    ['S8', T.s1 - CUT_LEAD],
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (ft >= cuts[i][1]) k = i;
  return { s: cuts[k][0], a: k === 0 ? T.start : cuts[k][1], b: cuts[k + 1]?.[1] ?? T.end + 1 };
}

interface St {
  T: V2Times;
  /** the take's beat at time t (fractional, from the aligned beat grid) */
  beat: (t: number) => number;
  room: PcRoom;
  core: PcCore;
  manual: Manual;
  /** the core's key (CORE_KEY) */
  key: ShotLight;
  /** the opening wide's cool rim (ROOM_WIDE.rim) */
  rim: ShotLight;
  spill: CurseSpill;
  /** when v2 takes the screen (the hook's last line holds it a little past v2's downbeat: video.ts sectionAt) */
  onScreen: number;
}
const ST = new WeakMap<SectionCtx, St>();


/** the core's state at t for shot s (pure) */
function coreState(T: V2Times, s: ShotId, t: number): Partial<CoreState> {
  switch (s) {
    case 'S2': {
      const boil = seg(t, T.boils - 0.15, T.boils + 0.3);
      const level = 1 - (1 - WATER_LOW) * minJerk(seg(t, T.away - 0.1, T.gone + 0.2));
      const hot = minJerk(seg(t, T.hot - 0.2, T.still + 0.3));
      // the rods are out of this story: pulled out, their tips quiet in the top of the core
      return { power: 1 + (S2_HOT - 1) * hot, rods: 0, flare: 0.15, water: level, boil, steam: 0.15 * seg(t, T.gone, T.still) };
    }
    case 'S5': {
      const a = minJerk(seg(t, T.lower, T.sparks + 0.2)) * RODS_HALF;
      const b = minJerk(seg(t, T.push, T.in + 0.5));
      const dark = minJerk(seg(t, T.in, T.dark + 0.2));
      return { power: 1.3 - 1.15 * dark, rods: a + (1 - a) * b, flare: 0.25, water: 1 };
    }
    case 'S6': {
      const lift = minJerk(seg(t, T.t1 - 0.1, T.rod + 0.15));
      const flare = minJerk(seg(t, T.speeds - 0.1, T.up));
      return { power: 0.8, rods: 1 - (1 - TIP_SHOW) * lift, flare: 0.05 + TIP_FLARE * flare, water: 1 };
    }
    case 'S8': {
      const a = THREE.MathUtils.smootherstep(t, T.slam - 0.05, T.fast) * SLAM_A;
      const b = minJerk(seg(t, T.fast, T.down3 + 0.3)) * (SLAM_B - SLAM_A);
      // no buzz on the model (mv-14): the rods slam home with weight, the tips flare
      return { power: 1.1, bias: -0.3, rods: a + b, flare: SLAM_FLARE, water: 1 };
    }
    default:
      return { power: 1.1, rods: 0 };
  }
}

/** the room's state at t (pure): the curse lamps as the verse leaves them (SPEED, NARROW MARGINS already lit) */
function roomState(T: V2Times, t: number): RoomState {
  return { reactor: { lamps: [1, 1, softStrike(t, T.feeds, CURSE_CARD.strike) * 1.25, softStrike(t, T.complications, CURSE_CARD.strike) * 1.25] }, roomEnv: ROOM_ENV, ceilingGlow: CEILING_GLOW };
}

type Framing = { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
/**
 * a camera on the core: look at `tgt` (core-local cm) from yaw/pitch (deg; yaw + = from the right), far enough to
 * show hw × hh cm around it in this aspect; `lift` raises the subject in the frame by that fraction of the frame's
 * height (so the lyric band at the bottom falls on the stand, not the action); returned in world space
 */
function onCore(core: PcCore, tgt: THREE.Vector3, hw: number, hh: number, yaw: number, pitch: number, fov: number, asp: number, lift = LYRIC_LIFT): Framing {
  const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const d = Math.max(hh / tan, hw / (tan * asp));
  const y = THREE.MathUtils.degToRad(yaw), p = THREE.MathUtils.degToRad(pitch);
  const t2 = tgt.clone();
  t2.y -= lift * 2 * d * tan;
  const pos = t2.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d));
  core.group.updateMatrixWorld(true);
  return { pos: core.group.localToWorld(pos), target: core.group.localToWorld(t2), fov };
}
/** a camera on a region of the manual's page (u, v, w, h fractions), from a reading angle `tilt` (deg) */
function onPage(m: Manual, R: { u: number; v: number; w: number; h: number }, tilt: number, fov: number, asp: number, margin = 1.12): Framing {
  const c = m.at(R.u + R.w / 2, R.v + R.h / 2);
  const n = m.normal();
  const top = m.at(R.u + R.w / 2, R.v).sub(c).normalize();
  const tan = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const d = Math.max((R.h * PAGE.h) / 2 / tan, (R.w * PAGE.w) / 2 / (tan * asp)) * margin;
  const a = THREE.MathUtils.degToRad(tilt);
  const dir = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(top, -Math.sin(a)).normalize();
  return { pos: c.clone().addScaledVector(dir, d), target: c, fov };
}
/** move a framing down by `k` of its frame height (its subject rises in the frame) */
function raise(f: Framing, k: number): Framing {
  const h = 2 * f.pos.distanceTo(f.target) * Math.tan(THREE.MathUtils.degToRad(f.fov) / 2);
  return { pos: f.pos.clone().setY(f.pos.y - k * h), target: f.target.clone().setY(f.target.y - k * h), fov: f.fov };
}
const blend = (a: Framing, b: Framing, k: number): Framing => ({ pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), fov: a.fov + (b.fov - a.fov) * k });
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

/** the camera for shot s at t (pure) */
function camera(st: St, sh: { s: ShotId; a: number; b: number }, t: number, asp: number): { f: Framing; ap: number; focus?: number } {
  const { T, room, core, manual } = st;
  const P = asp < 1;
  const y0 = core.anchor('rodBottom').y, H = CORE.H;
  const fx = CORE.x[CORE.fuel[TAG_FUEL]];
  switch (sh.s) {
    case 'S1':
    case 'S4': {
      // the curse's card (a-cam.ts CURSE_CARD): its lamp, sharp in the dim room, the lamps already lit glowing in from above
      const on = Math.max(sh.a, st.onScreen);
      const c = curseCardCam(room, sh.s === 'S1' ? 2 : 3, asp, minJerk(seg(t, on, sh.b)));
      return { f: { pos: c.pos, target: c.target, fov: c.fov }, ap: c.aperture, focus: c.focus };
    }
    case 'S2': {
      // A: the case in the room, high 3/4 → the face by "water"; B: on toward the lower channels; C: close on the
      // boiling; D: back out, the whole core running hotter
      const wide = onCore(core, core.anchor('case'), P ? S2_WIDE_P.hw : 70, 95, 34, 16, 34, asp, P ? S2_WIDE_P.lift : 0.04);
      const face = onCore(core, V(0, y0 + H * 0.48), CORE.R + 6, H * 0.62, S2_VIEW.face, 5, 30, asp);
      const near = onCore(core, V(P ? BOIL_NEAR_P.x : fx * 0.6, y0 + H * 0.42), P ? BOIL_NEAR_P.hw : 30, P ? BOIL_NEAR_P.hh : 22, S2_VIEW.near, 3, 28, asp, P ? BOIL_NEAR_P.lift : 0.14);
      const back = onCore(core, V(0, y0 + H * 0.5), CORE.R + (P ? 6 : 10), H * 0.7, S2_VIEW.back, 6, 30, asp, P ? BOIL_NEAR_P.backLift : 0.16);
      const push = P ? BOIL_NEAR_P.push : BOIL_PUSH, pull = P ? BOIL_NEAR_P.pull : GONE_PULL;
      let f = blend(wide, face, minJerk(seg(t, sh.a, T.water + FACE_LAND)));
      f = blend(f, near, minJerk(seg(t, T.boils - push[0], T.boils + push[1])));
      f = blend(f, back, minJerk(seg(t, T.gone - pull, sh.b - 0.05)));
      return { f, ap: APERTURE.core };
    }
    case 'S5': {
      const lift = P ? PLATE_LIFT_P : LYRIC_LIFT;
      const a = onCore(core, V(0, y0 + H * 0.55), CORE.R + 4, H * 0.7, RODS_VIEW.yaw[0], RODS_VIEW.pitch[0], 30, asp, lift);
      const b = onCore(core, V(0, y0 + H * 0.52), CORE.R + 2, H * 0.68, RODS_VIEW.yaw[1], RODS_VIEW.pitch[1], 30, asp, lift);
      return { f: blend(a, b, minJerk(seg(t, sh.a, sh.b))), ap: APERTURE.core };
    }
    case 'S6': {
      const tip = core.tip(2, TIP_SHOW);
      const a = onCore(core, V(tip.x, tip.y + 9), P ? 14 : 26, P ? 30 : 17, 26, 3, 26, asp);
      const b = onCore(core, V(tip.x, tip.y + 6), P ? 12 : 22, P ? 26 : 14, 18, 2, 26, asp);
      return { f: blend(a, b, minJerk(seg(t, sh.a, sh.b))), ap: APERTURE.close };
    }
    case 'S8': {
      const a = onCore(core, V(0, y0 + H * 0.56), CORE.R + 4, H * 0.66, SLAM_VIEW.yaw[0], SLAM_VIEW.pitch[0], 30, asp, P ? PLATE_LIFT_P : LYRIC_LIFT);
      const b = onCore(core, V(0, y0 + H * 0.2), P ? 30 : CORE.R * 0.8, P ? 46 : H * 0.36, SLAM_VIEW.yaw[1], SLAM_VIEW.pitch[1], 28, asp, 0.16);
      // one slow move down to the bottom as the tips go in (no jolt or punch: the rods' slam and the flare carry it)
      const f = blend(a, b, minJerk(seg(t, T.fast, T.first + 0.4)));
      return { f, ap: APERTURE.core };
    }
    case 'S3': {
      // 16:9: the title and panel 3a under the lyric (high), then down to 3b on "switches off"; 9:16: the whole
      // page, sitting high so the lyric (low) falls on the desk under it
      if (P) {
        const a = onPage(manual, S3_FRAMES.pAll, 14, 30, asp, 1.0), b = onPage(manual, S3_FRAMES.pPanels, 12, 30, asp, 1.0);
        return { f: blend(a, b, minJerk(seg(t, sh.a, sh.b))), ap: APERTURE.page };
      }
      const a = onPage(manual, S3_FRAMES.a, 16, 30, asp, 1.0), b = onPage(manual, S3_FRAMES.b, 14, 30, asp, 1.0);
      return { f: blend(a, b, minJerk(seg(t, T.switches - S3_TILT[0], T.off + S3_TILT[1]))), ap: APERTURE.page };
    }
    case 'S7': {
      // 16:9: the whole page right of centre (the lyric sits left, on the binder's open board), then in to ALL THE
      // WAY DOWN on "all the way down"; 9:16: the page, then its two panels
      if (P) {
        const a = onPage(manual, S7_FRAMES.pAll, 14, 30, asp, 1.0), b = onPage(manual, S7_FRAMES.pDown, 12, 30, asp, 1.0);
        return { f: blend(a, b, minJerk(seg(t, T.all - S7_PUSH[0], T.down2 + S7_PUSH[1]))), ap: APERTURE.page };
      }
      const a = onPage(manual, S7_FRAMES.l, 14, 30, asp, 1.0), b = onPage(manual, S7_FRAMES.down, 12, 30, asp, 1.0);
      return { f: blend(a, b, minJerk(seg(t, T.all - S7_PUSH[0], T.down2 + S7_PUSH[1]))), ap: APERTURE.page };
    }
  }
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    const room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    const core = await PcCore.create(ctx.cin, { stand: CORE_AT.stand });
    core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z);
    core.group.scale.setScalar(CORE_AT.scale);
    ctx.group.add(core.group);
    // the manual: open on the desk, its page facing up the desk's normal, its top toward the board
    const manual = await Manual.create(ctx.cin);
    const n = room.deskNormal();
    const x = new THREE.Vector3(1, 0, 0);
    const up = n.clone().cross(x).normalize();
    manual.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, n));
    manual.group.position.copy(room.deskPoint(MANUAL_AT.x, MANUAL_AT.s, 0.002));
    ctx.group.add(manual.group);
    // everything in the room takes the room's light (reflections scale with the tubes; shadows from the key)
    room.adopt(core.group);
    room.adopt(manual.group);
    const hookLines = ctx.clock.linesIn('hook');
    const hookLast = hookLines[hookLines.length - 1];
    const v2First = ctx.clock.linesIn('v2')[0];
    const bar = ctx.clock.range('v2')[0];
    const onScreen = Math.max(bar, Math.min(hookLast ? hookLast.t1 + 0.25 : bar, v2First ? v2First.t0 - 0.12 : bar));
    const key = new ShotLight(ctx.group);
    key.light.color.set(CORE_KEY.color);
    const rim = new ShotLight(ctx.group);
    rim.light.color.set(ROOM_WIDE.rim.color);
    const spill = new CurseSpill(ctx.group);
    ST.set(ctx, { T: v2Times(ctx), beat: (t) => ctx.clock.map.timeToBeat(t), room, core, manual, key, rim, spill, onScreen });
  },
  prepare(ctx, t) {
    const st = ST.get(ctx)!;
    const s = shotAt(st.T, t).s;
    if (s === 'S7') st.manual.draw('rod', { stamp: clamp01((t - st.T.paper) / 0.08) });
    else st.manual.draw(s === 'S3' ? 'fire' : 'rod', { stamp: s === 'S8' ? 1 : 0 });
  },
  update(ctx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.early);
    const st = ST.get(ctx)!;
    const { T, room, core } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const sh = shotAt(T, sub.frameT);
    const coreShot = sh.s === 'S5' || sh.s === 'S6' || sh.s === 'S8';
    // S2: the key rises (and the fill eases down) over the first move, the case in the room → the face (S2_VIEW)
    const keyK = coreShot ? 1 : sh.s === 'S2' ? minJerk(seg(t, sh.a, T.water + FACE_LAND)) : 0;
    const card = sh.s === 'S1' || sh.s === 'S4';
    // the opening wide's share of S2 (ROOM_WIDE): 1 in the first frame, 0 by the face
    const wideK = ROOM_WIDE.on && sh.s === 'S2' ? 1 - keyK : 0;
    const wideOn = ROOM_WIDE.on && sh.s === 'S2';
    const hallLight: RoomState = wideOn
      ? {
          lights: ROOM_WIDE.lights + (CORE_KEY.hall - ROOM_WIDE.lights) * keyK,
          fill: ROOM_WIDE.fill + (CORE_KEY.fill - ROOM_WIDE.fill) * keyK,
          pools: ROOM_WIDE.pools * wideK,
          ceilingGlow: CEILING_GLOW * (1 - (1 - ROOM_WIDE.ceiling) * wideK),
          tubes: (_i, tb) => (tb.row === 1 ? 1 - (1 - ROOM_WIDE.back) * wideK : 1),
        }
      : { lights: 1 - (1 - CORE_KEY.hall) * keyK, fill: 1 - (1 - CORE_KEY.fill) * keyK };
    room.update(t, { ...roomState(T, t), ...(card ? { lights: CURSE_CARD.lights, fill: CURSE_CARD.fill, gaugeLight: CURSE_CARD.gaugeLight } : hallLight) });
    cin.grade.exposure *= 1 + (ROOM_WIDE.exposure - 1) * wideK;
    if (card) st.spill.set(room, sh.s === 'S1' ? 2 : 3, softStrike(t, sh.s === 'S1' ? T.feeds : T.complications, CURSE_CARD.strike));
    else if (wideK > 0 && ROOM_WIDE.spill > 0) st.spill.set(room, ROOM_WIDE.spillLamp, ROOM_WIDE.spill * wideK);
    else st.spill.off();
    // the case's glass: on in the wide, faded for the close shots (its reflections of the tubes would veil the face)
    const glass = sh.s === 'S2' ? 1 - (1 - CLOSE_GLASS) * minJerk(seg(t, sh.a, T.water)) : CLOSE_GLASS;
    core.pose(t, { ...coreState(T, sh.s, t), glass });
    core.group.visible = sh.s === 'S2' || sh.s === 'S5' || sh.s === 'S6' || sh.s === 'S8';
    // the core's key in the rods shots (CORE_KEY)
    const keyLv = wideOn ? ROOM_WIDE.key + (1 - ROOM_WIDE.key) * keyK : keyK;
    if (keyLv > 0) {
      core.group.updateMatrixWorld(true);
      const c = core.anchor('center');
      const s2 = sh.s === 'S2';
      const lf = s2 ? S2_KEY.from : CORE_KEY.from;
      const from = core.group.localToWorld(c.clone().add(V(lf[0], lf[1], lf[2])));
      const at = core.group.localToWorld(c.clone().add(V(0, s2 ? S2_KEY.aim : 0, 0)));
      st.key.set(at, (s2 ? S2_KEY.lux : CORE_KEY.lux) * keyLv, { from, angle: CORE_KEY.angle, penumbra: CORE_KEY.penumbra });
    } else st.key.off();
    // the wide's cool rim from behind the case (ROOM_WIDE.rim)
    if (wideK > 0) {
      const R = ROOM_WIDE.rim;
      const c = core.anchor('case');
      st.rim.set(core.group.localToWorld(c.clone().add(V(R.at[0], R.at[1], R.at[2]))), R.lux * wideK, { from: core.group.localToWorld(c.clone().add(V(R.from[0], R.from[1], R.from[2]))), angle: R.angle, penumbra: R.penumbra });
    } else if (CORE_RIM.on && keyK > 0 && (sh.s === 'S5' || sh.s === 'S6' || sh.s === 'S8')) {
      const c = core.anchor('center');
      st.rim.set(core.group.localToWorld(c.clone()), CORE_RIM.lux * keyK, { from: core.group.localToWorld(c.clone().add(V(CORE_RIM.from[0], CORE_RIM.from[1], CORE_RIM.from[2]))), angle: CORE_RIM.angle, penumbra: CORE_RIM.penumbra });
    } else st.rim.off();
    const { f, ap, focus } = camera(st, sh, t, cin.camera.aspect);
    cin.shot(f.pos, f.target, { fov: f.fov, aperture: ap, focus });
  },
  hud(ctx, t) {
    const st = ST.get(ctx)!;
    const { T, core } = st;
    const cin = ctx.cin;
    const sh = shotAt(T, t);
    const P = cin.portrait;
    core.group.updateMatrixWorld(true);
    const w = (v: THREE.Vector3) => cin.project(core.group.localToWorld(v));
    const tag = (spec: TagSpec, pin: THREE.Vector3 | null, dx: number, dy: number, a: number) => {
      const p = pin ? w(pin) : { x: cin.W / 2, y: cin.H / 2 };
      drawTag(cin, spec, pin ? p : null, { x: p.x + dx * cin.W, y: p.y + dy * cin.H }, a);
    };
    const show = (t0: number, t1: number) => clamp01((t - t0 + TAG_LEAD) / TAG_IN) * clamp01((t1 - t) / 0.2);
    const cs = coreState(T, sh.s, t);
    const y0 = core.anchor('rodBottom').y;
    if (sh.s === 'S2') {
      const level = typeof cs.water === 'number' ? cs.water : 1;
      const ch = core.anchor('channel', TAG_FUEL);
      const wy = ch.clone();
      wy.y = y0 + CORE.H * Math.max(0.15, level * 0.55);
      tag(V2.water, wy, P ? 0.2 : 0.22, P ? -0.12 : 0.08, show(T.cooling, T.boils - 0.1));
      const gy = ch.clone();
      gy.y = y0 + CORE.H * 0.62;
      tag({ ...V2.gone, kind: 'red' }, gy, P ? 0.18 : 0.22, P ? 0.14 : 0.12, show(T.gone, sh.b));
    } else if (sh.s === 'S6') {
      const r = core.rodY(TIP_SHOW);
      const ab = core.anchor('rod', 2);
      ab.y = (r.absBottom + core.anchor('rodTop').y) / 2 + 1;
      tag(V2.absorber, ab, P ? -0.08 : -0.24, P ? -0.12 : -0.06, show(T.rod, sh.b));
      tag({ ...V2.tip, kind: 'red' }, core.tip(2, TIP_SHOW), P ? 0.08 : 0.26, P ? 0.1 : -0.04, show(T.tip, sh.b));
    }
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...ROOM_LOOK };
    const sh = shotAt(st.T, t);
    const s = sh.s;
    // low everywhere (so a line handed across a cut never jumps), the shots composed to keep the band clear;
    // 16:9's FIG. 7 sits right of centre with the lyric low on the left, over the binder's open board
    const P = ctx.cin.portrait;
    // 9:16: the last line ("...the speed-up tip.") is gone by the cut into build's clock shot, where the band sits on
    // UNIT 4's big letters (it lingered 0.7 s after "tip." across them; mv-sweep-5). The cut: video.ts sectionAt
    // holds v2 for HANDOFF_HOLD after its last line
    const L = ctx.clock.linesIn('v2');
    const goneBy = P && L.length ? L[L.length - 1].t1 + HANDOFF_HOLD : undefined;
    // one line at a time on the label (ONE_LINE: each line swaps in place for the one before)
    const clear = ONE_LINE.includes(s) ? { clearFirst: true } : {};
    if (s === 'S1' || s === 'S4') return { ...curseCardLook(ROOM_LOOK, 'lead', P), ...(CARD_NAME_EARLY ? { clearFirst: false } : {}) };
    if (s === 'S7' && !P) return { ...ROOM_LOOK, place: 'low', x: S7_LYRIC_X, align: 'left', width: 0.32, ...clear };
    return { ...ROOM_LOOK, place: 'low', goneBy, ...clear };
  },
};
export default section;
