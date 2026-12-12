import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame, Cinema } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01 } from '../../../kit/anim.ts';
import { springKick, minJerk } from '../../../kit/motion.ts';
import { MnPhone, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { GRIP } from '../../../heroes/mn-hand.ts';
import { MnOrb, orbBreath, drawOrb } from '../../../heroes/mn-orb.ts';
import { UI, wallpaper, statusBar, bannerStack, chatThread, suggest, suggestLayout, typedKeys, uiText, type Banner, type Msg } from '../../../heroes/mn-ui.ts';
import { drawResources, resourceLog, resourcesHeight } from '../../../heroes/mn-resources.ts';
import { Crowd, chorusState, ToolBadge, drawTally, drawTapMarks, aviationPulse, type CrowdTap, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { CHORUS } from '../look.ts';
import { SHARED, CHORUS_KIT } from '../copy.ts';
import { MN } from '../palette.ts';
import { Pocket, GAP } from './ch1-pocket.ts';
import { WindowBubbles } from './ch1-bubbles.ts';
import type { HookTimes } from './ch1-time.ts';
import { spotTime, AOC, AOC_GONE, nearCut } from './lyric-spot.ts';
import { NightWindow } from './one-window.ts';
import { Lap } from './ch1-lap.ts';

/**
 * THE HOOK (builder B): ch1 and ch2 share this choreography (ch1.ts and
 * ch2.ts pass their own times, words and crowd); E's final chorus reuses the
 * kit's pieces (heroes/mn-chorus.ts) with its own. Storyboard: docs/storyboard-11.md
 * (CH1, CH2). Book: Ch. 8 (Sable-mini "available to the general public …
 * Everyone"; "Everyone knows that AIs are just tools").
 *
 * Shots (chosen by frame time; words keyed by text through chorusTimes):
 *   ORB     start → "in"            the orb huge and glossy, hovering over the phone in your hand, filling the
 *                                   frame, breathing on the 808s; on "(mini)" it shrinks down into the screen
 *   POCKET  "in" → "I'm"            the jeans' front pocket, close: the phone slides in and lands on "pocket";
 *                                   its glow comes through the twill and spills out of the pocket mouth
 *   CITY    "I'm" → 2nd "I'm"       the crowd: a city of dark windows; they light, one by one, with the same orb
 *   CITY2   2nd "I'm" → "Sable"(2)  closer on the facades: every lit window breathes with the orb at once
 *   TOOL    "Sable"(2) → "Every"    the orb huge again; on "(mini)" it squashes small for a beat; on "tool" a
 *                                   lilac enamel badge, JUST A TOOL with a wrench, snaps onto its glass
 *   CHIP    "Every" → "just"        the phone, close: "AI involvement: none" types itself; the chip offers
 *                                   "AIs are just tools ✓"; the thumb taps it on "AIs"
 *   RIPPLE  "just" → post line      the city from above: the chip's green ✓ ripples across every lit window;
 *                                   a HUD tally counts the phones
 *   ONE     post line → DRIFT_AT    one phone: the bubble types "I'm here for you."; we pull back to the hand
 *   DRIFT   DRIFT_AT → end (ch1)    window to window along the facades: the same bubble pops at window after
 *                                   window; on the second "I'm here for you." a whole wave of them; crane out
 *   ch2: ONE runs to the end, and after its "you." the beat cuts out: the screen dims and the room goes dark.
 * Words: copy.ts CHORUS_KIT, CH1/CH2 (news, tally), SHARED (chorus chip, orb lines). Edit map: ../EDIT.md (B).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** where the pocket lives (phone units, far from the bedroom) and where the crowd lives (metres) */
const POCKET_AT = V(2000, 0, 0);
const CROWD_AT = V(-8000, 0, 0);
/** ORB: camera distance from the screen (units); the big orb's height above the glass and radius; the screen
 *  orb's centre (UI points) and radius it shrinks into */
/** ORB/TOOL: camera distance from the orb's centre in orb radii (A's guide: 1.4–2.2 fills the frame with the
 *  refraction; 2.2+ shows the whole ball): from → to over the shot */
// (ORB holds its distance while big: the shrink runs the whole shot, and a push-in fought it)
const ORB_RADII = { l: [2.6, 2.6], p: [4.6, 4.6] };
const TOOL_RADII = { l: [2.5, 2.15], p: [4.4, 3.8] };
const ORB_CAM = { l: 5.0, p: 6.2 };
/** ORB/TOOL: while big, the camera looks at the orb from low and in front, so the room's window (its city
 *  bokeh) is behind the glass; as it shrinks, the camera swings round onto the screen's normal */
/** how far the camera leans off the screen's normal toward the room's window (0 = straight down the normal,
 *  so the ball lens refracts the phone's own screen behind it) */
const ORB_LEAN = 0.32;
const ORB_BEHIND = V(-7, 11, -30);
const ORB_BIG = { k: 1.55, r: 1.05 };
const SCREEN_ORB = { x: 195, y: 372, r: 74 };
/** ORB: the shrink into the phone. The orb's size on screen falls ~13x within the ORB shot (~1.5 s in ch1), so it
 *  runs the whole shot at an even rate: the radius and the camera's distance both change exponentially, along a
 *  cruise with soft ramps (`ramp`: the share of the shrink spent speeding up, and again slowing down). It starts
 *  `lead` s before "Sable" (no earlier than `open` s into the shot) and ends `tail` s before the cut to the pocket;
 *  `end` = the camera's distance on the phone at the end (x ORB_CAM). (A min-jerk ease from 0.95 s before "(mini)"
 *  peaked at ~18 % a frame, a snap: now ~8 %.) */
const SHRINK = { lead: 0.3, open: 0.08, tail: 0.1, ramp: 0.2, end: 0.92 };
/** ORB/TOOL: the phone's status bar (2:14 AM ... LTE) is off while the big orb fills the frame: the ball refracted it into
 *  a stretched, doubled strip across its middle that smeared as the orb squashed on "(mini)" (59.9-60.2, 119.4-119.7).
 *  It fades back in over this share of the shrink (the orb small on the glass), so the pocket's phone has it. */
const ORB_STATUS_IN: [number, number] = [0.7, 1];
/** an even move with soft ramps: progress 0..1 at a constant speed between cosine ease-in and ease-out ramps, each
 *  `r` of the time */
function cruise(u: number, r: number) {
  const V = 1 / (1 - r);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < r) return V * (u / 2 - (r / (2 * Math.PI)) * Math.sin((Math.PI * u) / r));
  if (u > 1 - r) return 1 - V * ((1 - u) / 2 - (r / (2 * Math.PI)) * Math.sin((Math.PI * (1 - u)) / r));
  return V * (r / 2 + (u - r));
}
/** ORB (sweep 7): your lap behind the phone as the camera pulls out (it ended on a small phone in a black void): the
 *  jeans, far out of focus, the right pocket's mouth curving up from under your hand (ch1-lap.ts), laid under ORB's END
 *  line of sight (down the screen's normal; the phone is 'held' 3.2 units above the sheet): HEIGHT = the thighs' tops
 *  above the sheet (world units); AMT its brightness, LENS its self-defocus (aperture, world units) */
const LAP_HEIGHT = 1.2;
const LAP_AMT = 1;
const LAP_LENS = 0.035;
/** ORB: the orb's lilac on the hand that holds the phone (sweep 10 round 8, critic 8's AAA 2: in 9:16 the hand beside the
 *  glowing orb read near black-red). A light on the hand alone (MnHand.extraLight) from the orb's centre: its linear colour,
 *  its strength `k` × the orb's opacity (so it goes with the orb as it sinks into the glass). The hand's skin keeps its
 *  shoulder (GRIP.skinMax). `?mngriplilac=0` shows the hand as it was. */
const ORB_ON_HAND = { col: [0.62, 0.45, 1.0] as [number, number, number], k: 0.9, from: [0.7, 0.12] as [number, number] };
const ORB_ON_HAND_ON = !(typeof location !== 'undefined' && location.search.includes('mngriplilac=0'));
/** POCKET: the phone's x in the pocket, its start height (units above the scoop) and how far its top stands
 *  proud of the scoop at rest; the camera (offset from the scoop's centre; 16:9 fov 28, sweep 9: at 32 the leg's
 *  left side rolled away into black at the frame's edge) */
const POCKET_X = 0.1;
const POCKET_DROP = 3.4;
const POCKET_PROUD = 0.2;
/** POCKET's fall (sweep 9: the falling screen showed its status bar and the orb's name 3-4 times over, 8 sharp copies a
 *  frame): more sub-frame samples and a shorter shutter until this long after "pocket", so the blur is one smooth smear */
const POCKET_BLUR = { samples: 32, shutter: 0.3, after: 0.15 };
/** POCKET's lens fill (sweep 10, Grade.dofFill): once the phone has landed the shot is back on 8 lens samples, and the
 *  out-of-focus topstitching at the frame's left showed as two or three sharp copies of each thread; with the fill each
 *  melts into one soft line. 1 = on (1.3 to 1.5 is creamier), 0 = off. Only what is far out of focus changes */
const POCKET_FILL = 1;
/** ORB and TOOL: the big orb's glow takes the kick over this many frames (sweep 10 round 4: the kick's one-frame attack
 *  stepped the whole frame about 12% brighter in one frame; 1 = the old step, `?mnkick=0` on the URL) */
const KICK_RAMP = typeof location !== 'undefined' && location.search.includes('mnkick=0') ? 1 : 7;
const POCKET_CAM = { l: { pos: V(2.3, -0.4, 6.6), look: V(0.0, 0.35, 0), fov: 28 }, p: { pos: V(1.6, -0.6, 8.6), look: V(0.0, 0.2, 0), fov: 46 } };
/** CITY: the camera (crowd coords); the lit share grows from cfg.lit0 to cfg.lit */
/** CITY: across the rooftops from just above them, the towers against the city's hazy sky (a slow push) */
const CITY_CAM = { l: { a: V(-60, 46, 190), b: V(-52, 44, 168), look: V(12, 34, -60), fov: 30 }, p: { a: V(-60, 50, 195), b: V(-52, 48, 172), look: V(8, 40, -60), fov: 50 } };
/** CITY2: low at the corner of an edge tower, looking up its face (offsets from the facade's right end, metres) */
// (further back and less steep than it was: from 15 m the tower's windows floated on a black sky; from across the
// street the hazy horizon and the neighbours' windows frame it)
const CITY2_CAM = { l: { a: V(9, 3.0, 36), b: V(7.5, 3.6, 33.5), lookX: -0.45, lookY: 0.4, fov: 46 }, p: { a: V(7, 3.0, 40), b: V(5.5, 3.6, 37.5), lookX: -0.4, lookY: 0.45, fov: 60 } };
/** TOOL: the badge's size relative to the orb, where it sits (camera-space direction: inward enough to stay whole in
 *  the frame), its fly-in (s: an arc that eases in, no overshoot or spin-up) and the soft press as it pins on (spring
 *  frequency, damping, how much it squashes: one gentle bump, it used to wobble at 7 Hz) */
const BADGE = { size: 0.21, dir: V(0.25, 0.04, 0.97), proud: 1.08, fly: 0.5, spin: 1.1, press: { freq: 4, zeta: 0.6, scale: 0.04 } };
/** TOOL: the badge's contact shadow on the orb's glass (sweep 7: it read as floating): strength, its angular radius
 *  (rad, the badge covers ~0.2), and how far it falls away from the key (camera right, down: share of R) */
const BADGE_SHADOW = { k: 0.6, ang: 0.34, off: [0.05, -0.07] as [number, number] };
/** CHIP: camera (screen framing fill and aim, UI points) */
/** CHIP: the whole screen (the news banner up top says what the chip explains away); in 16:9 the phone sits
 *  right of centre (shift, a share of the half-frame) and the read-along on the left */
// (9:16: the phone a little smaller and lower, so the two-line read-along above it clears the frame's top edge)
const CHIP_CAM = { fill: { l: 0.92, p: 0.76 }, aimY: { l: 410, p: 345 }, shift: { l: 0.42, p: 0 } };
/** the read-along's x in 16:9 for the phone shots with the phone shifted right */
const LYRIC_X = 0.27;
/** ch2 CHIP opens close on the RESOURCES widget and the news (fill, aim in UI points), then tilts to CHIP_CAM */
// (sweep 7, 16:9: 1.4 / 230, was 1.65 / 210: the tilt down to the chip peaked at 32 px a frame)
const CHIP_RES = { fill: { l: 1.4, p: 1.02 }, aimY: { l: 230, p: 250 } };
/** ch2 CHIP: the tilt from the widget down to the chip starts this long after the shot opens and ends this long
 *  before "AIs" (s) */
const CHIP_TILT = { after: 0.0, before: 0.15 };
/** CHIP (sweep 7): the phone held up in bed ('lying', as ONE: the cameras frame its rest pose, so the framing, the
 *  thumb and the tap are the same in the phone's frame), with ONE's bedroom window across the room behind it, fixed
 *  for the shot and framed in its END camera (CHIP_CAM): 16:9 upper left, above the read-along (TOOL_CHIP_SPOT, low
 *  left), the hand's side dark; 9:16 behind the phone, its lights in the side strips. `behind` = units behind the
 *  camera's target, `at` = the opening's centre in the frame; AMT its brightness, LENS its self-defocus */
const CHIP_POSE: PoseName = 'lying';
const CHIP_WINDOW = { l: { behind: 45, at: [-0.5, 0.5] as [number, number] }, p: { behind: 26, at: [0.0, 0.3] as [number, number] } };
const CHIP_WINDOW_AMT = 0.7;
const CHIP_WINDOW_LENS = 0.06;
/** where the thumb waits (UI points, lift mm) until it reaches for a chip */
const THUMB_REST = GRIP.rest;
/** RIPPLE: the ripple's speed (m/s) and the camera */
const RIPPLE_SPEED = 230;
const RIPPLE_CAM = { l: { a: V(-90, 130, 130), b: V(-84, 124, 118), look: V(0, 10, -10), fov: 38 }, p: { a: V(-90, 140, 140), b: V(-84, 134, 128), look: V(0, 14, -10), fov: 56 } };
/** ch1 ONE → DRIFT: the cut to the facades this long after the first post line ends */
const DRIFT_AFTER = 2.0;
/** ONE: the pull back from the bubble starts this long into the shot (s) and goes this far (0..1 of the way to
 *  ONE_CAM); ch2's shot is short, so it starts at once and goes part of the way (was a 0.7 s whip) */
const ONE_PULL = { ch1: { delay: 1.2, amount: 1 }, ch2: { delay: 0.12, amount: 0.5 } };
/** ONE's end framing (sweep 7): the phone held up in bed ('lying' pose), seen from your eyes a little to its right,
 *  with the bedroom window across the room behind it, far out of focus (one-window.ts: the wall, the city's lights;
 *  WINDOW_PLACE puts the opening in the frame). In the phone's rest frame: d out of the screen, right, up (world
 *  units, 10 cm); aim = where the camera looks (offsets from the phone's centre) */
const ONE_CAM = { l: { d: 5.0, right: 0.9, up: 0.25, aimRight: -0.62, aimUp: 0.22, fov: 30, aperture: 0.045 }, p: { d: 5.6, right: 0.45, up: 0.2, aimRight: -0.05, aimUp: -0.22, fov: 42, aperture: 0.045 } };
/** ch1 DRIFT → CRANE: the cut to the crane this long after the second post line ends (s); the crane rises from
 *  CRANE_FROM (crowd coords, looking at CRANE_LOOK) to DRIFT_CRANE over the city, one slow move to the end */
const CRANE_AFTER = 0.05;
const CRANE_FROM = { l: V(-18, 62, 150), p: V(-18, 66, 158) };
const CRANE_LOOK = { from: V(4, 24, -10), to: V(0, 18, 0) };
/** DRIFT: dolly along a facade (crowd coords), bubbles per wave */
/** DRIFT: a dolly along an edge tower's face (offsets from its left end: x along the face, y up, z out), looking a
 *  little ahead; CRANE (its own shot, after a cut): up and back over the whole city */
const DRIFT_CAM = { l: { a: V(-2, 17, 15), b: V(13, 22, 14), ahead: 5, fov: 40 }, p: { a: V(4, 17, 18), b: V(12, 23, 17), ahead: 0, fov: 58 } };
const DRIFT_CRANE = { l: V(-30, 120, 260), p: V(-30, 130, 270) };
const N_BUBBLES = 18;
/** DRIFT: bubbles go on windows between these heights (m), the dolly's band */
const BUBBLE_BAND = [9, 34];
/** DRIFT: the bubble's width (m) and brightness */
const BUBBLE = { w: 3.8, glow: 1.0 };
/** the crowd's look in this section */
const CROWD_GRADE = { grain: 0.055, halation: 0.3, bloom: 0.38, vignette: 0.42, aberration: 0.2, contrast: 1.1, exposure: 1.15 };
/** read-along placement per shot (fraction of frame height; 16:9 / 9:16) */
/** TOOL and CHIP share one spot, since the chorus's first line is read ahead (lyric-spot.ts) across the cut between
 *  them: 16:9 low on the left (the badge, then the phone, at the right); 9:16 at the top, the first row clear of the
 *  frame's 64-px safe margin (it was ~20 px from the top). (16:9 CHIP sat mid-left and TOOL low in the middle: the line
 *  faded in as a smear under the orb and jumped on the cut.) */
/** the echo "(mini)" stays under its own line, "SABLE-MINI", which holds dimmed until the echo ends (the lyric kit's
 *  opt-in `echoWithLead`, sweep 10 round 3): it used to drop under the NEXT line, so the screen read "IN YOUR POCKET /
 *  mini" and "I'M JUST A TOOL / mini" (52.9, 60.0, 112.4, 119.6). The kit says not to combine it with `clearFirst`, which
 *  this hook set before. `?mnecho=0` on the URL shows the old placement */
const ECHO_WITH_LEAD = !(typeof location !== 'undefined' && location.search.includes('mnecho=0'));
const TOOL_CHIP_SPOT = { l: 0.86, p: 0.118, x: LYRIC_X, width: 0.42 };
const LYRIC_PLACE: Record<Shot, { l: number; p: number; x?: number; width?: number }> = {
  // 16:9 low left, beside the phone (sweep 7: centred, "SABLE-MINI" and the "mini" echo lay on the phone's lower bezel
  // as the camera pulled out, 52.3 / 111.0); 9:16 under the phone
  ORB: { l: 0.86, p: 0.82, x: LYRIC_X, width: 0.42 },
  // low on the plain denim below the pocket (at the top, the stacked lines ran off the frame)
  POCKET: ECHO_WITH_LEAD ? { l: 0.86, p: 0.84, x: LYRIC_X, width: 0.42 } : { l: 0.86, p: 0.84 },
  // (the city shots at the pocket's height: "in your pocket" and "(pocket)" are still on screen at the cut to CITY and
  // jumped on it)
  CITY: ECHO_WITH_LEAD ? { l: 0.86, p: 0.84, x: LYRIC_X, width: 0.42 } : { l: 0.86, p: 0.84 },
  CITY2: ECHO_WITH_LEAD ? { l: 0.86, p: 0.84, x: LYRIC_X, width: 0.42 } : { l: 0.86, p: 0.84 },
  TOOL: TOOL_CHIP_SPOT,
  CHIP: TOOL_CHIP_SPOT,
  RIPPLE: { l: 0.86, p: 0.84 },
  ONE: { l: 0.86, p: 0.84 },
  DRIFT: { l: 0.86, p: 0.84 },
  CRANE: { l: 0.86, p: 0.84 },
};

export interface HookCfg {
  id: 'ch1' | 'ch2';
  times: (ctx: SectionCtx) => HookTimes;
  /** the crowd's lit share at full, and as she starts singing "I'm here for you" (the windows light up between) */
  lit: number;
  lit0: number;
  /** extra ripple origins (crowd coords) after the first */
  rippleOrigins: { x: number; z: number; delay: number }[];
  tally: string;
  news: { app: string; title: string; body: string };
  /** show C's RESOURCES widget, long, in the screen's corner */
  resources: boolean;
  /** ch1: the post-chorus drifts window to window; ch2: one phone, then the beat cuts out */
  drift: boolean;
}

type Shot = 'ORB' | 'POCKET' | 'CITY' | 'CITY2' | 'TOOL' | 'CHIP' | 'RIPPLE' | 'ONE' | 'DRIFT' | 'CRANE';

function bounds(T: HookTimes, cfg: HookCfg) {
  const p0 = T.post[0];
  const rippleEnd = (p0?.t0 ?? T.l6End + 0.5) - 0.1;
  return {
    pocket: T.l2 - 0.02,
    city: T.l3 - 0.1,
    city2: T.im2 - 0.1,
    tool: T.sable2 - 0.1,
    chip: T.l6 - 0.1,
    ripple: T.just - 0.06,
    one: rippleEnd,
    drift: cfg.drift && p0 ? p0.t1 + DRIFT_AFTER : Infinity,
    crane: cfg.drift && T.post[1] ? T.post[1].t1 + CRANE_AFTER : Infinity,
  };
}
function shotAt(T: HookTimes, cfg: HookCfg, t: number): Shot {
  const b = bounds(T, cfg);
  if (t < b.pocket) return 'ORB';
  if (t < b.city) return 'POCKET';
  if (t < b.city2) return 'CITY';
  if (t < b.tool) return 'CITY2';
  if (t < b.chip) return 'TOOL';
  if (t < b.ripple) return 'CHIP';
  if (t < b.one) return 'RIPPLE';
  if (t < b.drift) return 'ONE';
  if (t < b.crane) return 'DRIFT';
  return 'CRANE';
}
const ROOM_SHOTS: Shot[] = ['ORB', 'TOOL', 'CHIP', 'ONE', 'POCKET'];
const CITY_SHOTS: Shot[] = ['CITY', 'CITY2', 'RIPPLE', 'DRIFT', 'CRANE'];

interface State {
  T: HookTimes;
  phone: MnPhone;
  orb: MnOrb;
  pocket: Pocket;
  badge: ToolBadge;
  crowd: Crowd;
  bubbles: WindowBubbles;
  /** ONE: the bedroom window behind the phone */
  win: NightWindow;
  /** ORB: your lap behind the phone */
  lap: Lap;
  /** the windows that pop bubbles in DRIFT (two waves), and those that get HUD ✓ marks in RIPPLE */
  driftWins: WindowRef[];
  /** the edge tower the city shots get close to: its +z face (crowd coords) */
  facade: { b: number; x0: number; x1: number; z: number; h: number };
  markWins: WindowRef[];
  resources: ReturnType<typeof resourceLog> | null;
}
const ST = new WeakMap<SectionCtx, State>();

// ---------------------------------------------------------------- the crowd's taps and lit share
function taps(T: HookTimes, cfg: HookCfg): CrowdTap[] {
  const out: CrowdTap[] = [{ t0: T.just, origin: { x: -60, z: 90 }, speed: RIPPLE_SPEED, share: 1, jitter: 0.25 }];
  for (const o of cfg.rippleOrigins) out.push({ t0: T.just + o.delay, origin: { x: o.x, z: o.z }, speed: RIPPLE_SPEED, share: 1, jitter: 0.3 });
  return out;
}
function litAt(T: HookTimes, cfg: HookCfg, t: number) {
  // the windows light up one by one through "I'm here for you, I'm here for you"
  return lerp(cfg.lit0, cfg.lit, smooth(seg(t, T.l3 - 0.1, T.l3End)));
}

// ---------------------------------------------------------------- the screens
function drawOrbScreen(c: CanvasRenderingContext2D, t: number, breath: number, hide3d: number, bar: number) {
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.9, orbAt: [SCREEN_ORB.x / UI.w, SCREEN_ORB.y / UI.h] });
  if (bar > 0) statusBar(c, UI.w, { alpha: bar });
  drawOrb(c, SCREEN_ORB.x, SCREEN_ORB.y, SCREEN_ORB.r * (1 + 0.04 * breath), { t, breath, halo: 1 });
  c.save();
  c.globalAlpha = hide3d;
  uiText(c, SHARED.assistant, { x: 40, y: SCREEN_ORB.y + SCREEN_ORB.r + 30, w: UI.w - 80, h: 26 }, UI.ink, { id: 'mini/hook/orb-name', maxSize: 22, weight: 650, align: 'center' });
  uiText(c, SHARED.orb.here, { x: 40, y: SCREEN_ORB.y + SCREEN_ORB.r + 62, w: UI.w - 80, h: 20 }, UI.inkDim, { id: 'mini/hook/orb-here', maxSize: 15, weight: 500, align: 'center' });
  c.restore();
}

/** the chip screen's field + keyboard area (UI points) */
const CHIP_RECT = { x: 0, y: 300, w: 390, h: 844 - 306 };
/** how fast the chip's label types (characters a second) */
const CHIP_CPS = 17;

/** the tallest tower on the city's +z edge near the middle: its +z face is what CITY2 and DRIFT get close to */
function pickFacade(crowd: Crowd) {
  let best = crowd.buildings[0];
  let score = -Infinity;
  for (const b of crowd.buildings) {
    if (b.z + b.d / 2 < crowd.half - crowd.pitch * 0.7) continue;
    const sc = b.h - Math.abs(b.x) * 0.35 + b.w * 0.4;
    if (sc > score) {
      score = sc;
      best = b;
    }
  }
  return { b: best.i, x0: best.x - best.w / 2, x1: best.x + best.w / 2, z: best.z + best.d / 2, h: best.h };
}

function drawChipScreen(c: CanvasRenderingContext2D, t: number, T: HookTimes, cfg: HookCfg, st: State) {
  wallpaper(c, { x: 0, y: 0, w: UI.w, h: UI.h }, t, { glow: 0.5, dim: 0.35 });
  statusBar(c, UI.w, {});
  const b: Banner[] = [{ app: cfg.news.app, title: cfg.news.title, body: cfg.news.body, t0: T.l6 - 0.6, icon: 'news' }];
  let y = 58;
  if (st.resources) {
    const w = 170;
    const h = resourcesHeight(w, 9);
    drawResources(c, { x: 12, y, w, h }, t, st.resources, { maxRows: 9 });
    bannerStack(c, 12 + w + 8, y, UI.w - w - 32, b, t);
  } else bannerStack(c, 12, y, UI.w - 24, b, t);
  suggest(c, CHIP_RECT, { typed: SHARED.chorusChip.label, chip: SHARED.chorusChip.chip }, T.ais, t, {
    label: CHORUS_KIT.fieldLabel,
    sides: ['', ''],
    tType: T.l6 - 0.05,
    cps: CHIP_CPS,
    id: `mini/${cfg.id}/chip`,
  });
}

function chatMsgs(T: HookTimes, i: number): Msg[] {
  const p = T.post[i];
  if (!p) return [];
  return [
    { from: 'sable', text: SHARED.orb.hi, t0: p.t0 - 30, typing: 0 },
    { from: 'sable', text: SHARED.orb.here, t0: p.t0 + 0.02, typing: 0.7, typeOut: Math.max(0.6, p.you - p.t0 + 0.25) },
  ];
}

/** ONE's end camera (ONE_CAM) on the phone's rest pose */
function oneEnd(phone: MnPhone, P: boolean) {
  const C = ONE_CAM[P ? 'p' : 'l'];
  const c = phone.restPoint(0.5, 0.5);
  const n = phone.restNormal();
  const up = phone.restUp();
  const right = new THREE.Vector3().crossVectors(up, n).normalize();
  const pos = c.clone().addScaledVector(n, C.d).addScaledVector(right, C.right).addScaledVector(up, C.up);
  const target = c.clone().addScaledVector(right, C.aimRight).addScaledVector(up, C.aimUp);
  return { pos, target, fov: C.fov, aperture: C.aperture };
}

// ---------------------------------------------------------------- the section
export function hookSection(cfg: HookCfg): CinemaSection {
  return {
    async setup(ctx) {
      const T = cfg.times(ctx);
      const phone = await MnPhone.create(ctx.cin, {});
      ctx.group.add(phone.group);
      const orb = new MnOrb();
      ctx.group.add(orb.mesh);
      const pocket = new Pocket();
      pocket.group.position.copy(POCKET_AT);
      ctx.group.add(pocket.group);
      const badge = new ToolBadge(ctx.cin.envMap, CHORUS_KIT.badge);
      ctx.group.add(badge.group);
      const crowd = await Crowd.create(ctx.cin, {});
      crowd.group.position.copy(CROWD_AT);
      ctx.group.add(crowd.group);
      const bubbles = new WindowBubbles(SHARED.orb.here, N_BUBBLES, BUBBLE.w);
      ctx.group.add(bubbles.group);
      const win = new NightWindow(ctx.cin);
      ctx.group.add(win.group);
      const lap = new Lap(ctx.cin);
      ctx.group.add(lap.group);
      // windows for the drift's bubbles (facing the drift camera, nearest its path first) and the ripple's ✓ marks
      const portrait = ctx.cin.portrait;
      const W = (v: THREE.Vector3) => v.clone().add(CROWD_AT);
      const facade = pickFacade(crowd);
      const dc = DRIFT_CAM[portrait ? 'p' : 'l'];
      const mid = V(facade.x0, 0, facade.z).add(dc.a.clone().lerp(dc.b, 0.5));
      // the bubbles: lit windows on the faces the dolly passes, in the order it passes them
      const driftWins = crowd
        .windows({ lit: cfg.lit, facing: W(mid), near: W(V(mid.x + 6, mid.y, facade.z)), radius: 40, max: 200, minFloor: 2 })
        .filter((r) => r.face === 2 && Math.abs(crowd.windowFrame(r).city.z - facade.z) < 1.5)
        .filter((r) => {
          const y = crowd.windowFrame(r).city.y;
          return y > BUBBLE_BAND[0] && y < BUBBLE_BAND[1];
        })
        .sort((a, b2) => crowd.windowFrame(a).city.x - crowd.windowFrame(b2).city.x)
        .filter((_, i, all) => i % Math.max(1, Math.floor(all.length / N_BUBBLES)) === 0)
        .slice(0, N_BUBBLES);
      const rc = RIPPLE_CAM[portrait ? 'p' : 'l'];
      // the ✓ marks: one window per building, spread over the view
      const seenB = new Set<number>();
      const markWins = crowd
        .windows({ lit: cfg.lit, facing: W(rc.a), near: W(V(0, 20, 0)), max: 2000, minFloor: 2 })
        .filter((r) => (seenB.has(r.b) ? false : (seenB.add(r.b), true)))
        .slice(0, 60);
      ST.set(ctx, { T, phone, orb, pocket, badge, crowd, bubbles, win, lap, driftWins, facade, markWins, resources: cfg.resources ? resourceLog(ctx.clock) : null });
    },

    prepare(ctx, t) {
      const st = ST.get(ctx);
      if (!st) return;
      const { T, phone } = st;
      const shot = shotAt(T, cfg, t);
      if (!ROOM_SHOTS.includes(shot)) return;
      const breath = orbBreath(ctx.clock, t);
      if (shot === 'ORB' || shot === 'POCKET' || shot === 'TOOL') {
        const c = chorusState(T, t);
        const hide = shot === 'ORB' ? smooth(seg(c.orb.shrink, 0.7, 1)) : 1;
        const bar = shot === 'POCKET' ? 1 : shot === 'TOOL' ? 0 : smooth(seg(c.orb.shrink, ORB_STATUS_IN[0], ORB_STATUS_IN[1]));
        phone.screen.draw = (g, tt) => drawOrbScreen(g, tt, breath, hide, bar);
      } else if (shot === 'CHIP') {
        phone.screen.draw = (g, tt) => drawChipScreen(g, tt, T, cfg, st);
      } else {
        const msgs = chatMsgs(T, 0);
        phone.screen.draw = (g, tt) => {
          wallpaper(g, { x: 0, y: 0, w: UI.w, h: UI.h }, tt, { glow: 0.35, dim: 0.6 });
          statusBar(g, UI.w, {});
          chatThread(g, { x: 0, y: 46, w: UI.w, h: UI.h - 46 - 90 }, msgs, tt, { id: `mini/${cfg.id}/chat` });
        };
      }
      phone.prepare(t);
    },

    update(ctx: SectionCtx, sub: SubFrame) {
      const st = ST.get(ctx)!;
      const { T, phone, orb, pocket, badge, crowd, bubbles, win, lap } = st;
      const cin = ctx.cin;
      const P = cin.portrait;
      const k = P ? 'p' : 'l';
      const t = sub.t;
      const shot = shotAt(T, cfg, sub.frameT);
      const b = bounds(T, cfg);
      const c = chorusState(T, t);
      const breath = orbBreath(ctx.clock, t);
      const kick = ctx.clock.audio.kickP(t, 0.16);
      // (the kick's attack is one frame: with the big orb filling the frame that was a step of the whole frame's level,
      // 59.27, 110.10, 118.80; in ORB and TOOL the orb's glow and the bloom take it over KICK_RAMP frames)
      // (and the orb's breath, which rides the same kick: orbBreath's own attack is instant too)
      let kickSoft = kick;
      let breathSoft = breath;
      if (KICK_RAMP > 1 && (shot === 'ORB' || shot === 'TOOL')) {
        kickSoft = 0;
        breathSoft = 0;
        for (let i = 0; i < KICK_RAMP; i++) {
          kickSoft += ctx.clock.audio.kickP(t - i / 30, 0.16) / KICK_RAMP;
          breathSoft += orbBreath(ctx.clock, t - i / 30) / KICK_RAMP;
        }
      }
      const inRoom = ROOM_SHOTS.includes(shot);
      const inCity = CITY_SHOTS.includes(shot);
      phone.group.visible = inRoom;
      crowd.group.visible = inCity;
      pocket.group.visible = shot === 'POCKET';
      badge.group.visible = shot === 'TOOL';
      orb.mesh.visible = shot === 'ORB' || shot === 'TOOL';
      bubbles.group.visible = shot === 'DRIFT';
      win.group.visible = shot === 'ONE';
      lap.group.visible = shot === 'ORB';
      // the orb's light on the hand is off in every shot but ORB (set again below; a pure function of the frame)
      phone.hand?.extraLight({ x: 0, y: 1, z: 0 }, 0, 0, 0);
      cin.scene.background = new THREE.Color(0, 0, 0);

      let pos = new THREE.Vector3();
      let tgt = new THREE.Vector3();
      let fov = 30;
      let focus: number | undefined;
      let aperture = 0.02;

      if (shot === 'ORB' || shot === 'TOOL') {
        phone.update(t, { pose: 'held', shake: 0.004 });
        const rSmall = (SCREEN_ORB.r / UI.h) * 1.4369;
        if (shot === 'ORB') {
          // the lap, framed in the shot's end camera (the shrink done: down the screen's normal at the screen orb)
          const Se = phone.restPtToWorld(SCREEN_ORB.x, SCREEN_ORB.y);
          const camE = Se.clone().addScaledVector(phone.restNormal(), rSmall * 0.3 + ORB_CAM[k] * SHRINK.end);
          lap.place(camE, Se, LAP_HEIGHT);
        }
        const S = phone.ptToWorld(SCREEN_ORB.x, SCREEN_ORB.y);
        const n = phone.screenNormal();
        const up = phone.screenUp();
        const right = new THREE.Vector3().crossVectors(up, n).normalize();
        // the shrink: radius falls exponentially (it reads as steady), the orb sinks onto the glass
        const s = shot === 'ORB' ? cruise(seg(t, Math.max(T.start + SHRINK.open, T.sable1 - SHRINK.lead), b.pocket - SHRINK.tail), SHRINK.ramp) : 0;
        // TOOL: "(mini)" squashes it small for a beat
        const squash = shot === 'TOOL' && Number.isFinite(T.mini2) ? 0.22 * Math.sin(Math.PI * clamp01((t - T.mini2) / 0.55)) * (t > T.mini2 ? 1 : 0) : 0;
        const badgeHit = shot === 'TOOL' ? springKick(t, T.tool + 0.02, BADGE.press.freq, BADGE.press.zeta) : 0;
        const R = ORB_BIG.r * Math.pow(rSmall / ORB_BIG.r, s) * (1 - squash) * (1 + 0.035 * badgeHit);
        const kk = lerp(ORB_BIG.k, rSmall * 0.3, s);
        const C = S.clone().addScaledVector(n, kk);
        orb.backdropPhone(phone);
        orb.update({ center: C, radius: R, t, breath: breathSoft, spin: t * 0.25, opacity: 1 - smooth(seg(s, 0.86, 1)), glow: 1 + 0.25 * kickSoft });
        if (phone.hand) {
          // the orb's lilac on the hand (ORB_ON_HAND; TOOL and the flag: black, the light off)
          const kH = shot === 'ORB' && ORB_ON_HAND_ON ? ORB_ON_HAND.k * (1 - smooth(seg(s, 0.86, 1))) : 0;
          const toOrb = C.clone().sub(phone.screenPoint(ORB_ON_HAND.from[0], ORB_ON_HAND.from[1]));
          phone.hand.extraLight(toOrb, ORB_ON_HAND.col[0] * kH, ORB_ON_HAND.col[1] * kH, ORB_ON_HAND.col[2] * kH);
        }
        // camera: along the screen's normal, looking down at the orb; a slow push, then out as it shrinks
        const D = ORB_CAM[k] * (shot === 'ORB' ? SHRINK.end : 0.96 - 0.04 * smooth(seg(t, b.tool, b.chip)));
        const behind = C.clone().sub(ORB_BEHIND).normalize();
        const lean = n.clone().lerp(behind, ORB_LEAN).normalize();
        const dir = lean.clone().lerp(n, s).normalize();
        // the distance: radii of the big orb while it's big, then the plain screen framing as it shrinks
        const RR = (shot === 'ORB' ? ORB_RADII : TOOL_RADII)[k];
        const shotU = shot === 'ORB' ? smooth(seg(t, T.start, Number.isFinite(T.mini1) ? T.mini1 : T.sable1End)) : smooth(seg(t, b.tool, b.chip));
        const Dbig = ORB_BIG.r * lerp(RR[0], RR[1], shotU);
        // (ORB: exponentially, like the radius, so the orb's size on screen falls at an even rate)
        const Dcam = shot === 'ORB' ? Dbig * Math.pow(D / Dbig, s) : lerp(Dbig, D, s);
        pos = C.clone().addScaledVector(dir, Dcam);
        tgt = C.clone().lerp(S, s);
        void right;
        void up;
        fov = P ? 38 : 28;
        // focus on the front skin (A: dist − 0.85·r; aperture ≤ r × 0.003)
        focus = Math.max(0.2, pos.distanceTo(C) - R * 0.85);
        aperture = Math.min(0.05, R * 0.003 + 0.02 * s);
        // TOOL: the badge flies in and snaps onto the glass on "tool"
        if (shot === 'TOOL') {
          const camDir = pos.clone().sub(C).normalize();
          const cRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize().negate();
          const cUp = new THREE.Vector3().crossVectors(cRight, camDir).normalize().negate();
          const d = camDir.clone().multiplyScalar(BADGE.dir.z).addScaledVector(cRight, BADGE.dir.x * (P ? 0.7 : 1)).addScaledVector(cUp, BADGE.dir.y).normalize();
          // it sits just proud of the glass (the orb breathes up to 4% and pulses: at 1.005 R its face sank into the glass
          // and vanished for a frame)
          const home = C.clone().addScaledVector(d, R * BADGE.proud);
          const u = clamp01((t - (T.tool - BADGE.fly)) / BADGE.fly);
          const e = u >= 1 ? 1 : 1 - Math.pow(1 - u, 3);
          const from = home.clone().addScaledVector(cRight, R * 2.6).addScaledVector(cUp, R * 1.4).addScaledVector(camDir, R * 1.2);
          badge.group.position.copy(from.clone().lerp(home, Math.min(1, e)));
          const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d);
          const spin = (1 - Math.min(1, e)) * BADGE.spin;
          q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.25 + spin)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.0));
          badge.group.quaternion.copy(q);
          badge.group.scale.setScalar(R * BADGE.size * (u > 0 ? 1 : 0.0001) * (1 - BADGE.press.scale * badgeHit));
          badge.group.visible = u > 0;
          // its shadow on the glass grows in as it lands (it was a badge floating over the orb)
          const sd = d.clone().addScaledVector(cRight, BADGE_SHADOW.off[0]).addScaledVector(cUp, BADGE_SHADOW.off[1]);
          orb.contact(sd, BADGE_SHADOW.ang, BADGE_SHADOW.k * smooth(seg(e, 0.55, 1)));
        } else orb.contact(null);
      } else if (shot === 'POCKET') {
        // the phone drops into the pocket: falls, lands on "pocket", settles
        const tLand = T.pocket + 0.06;
        const u = clamp01((t - b.pocket) / Math.max(0.1, tLand - b.pocket));
        const fall = u * u * (3 - 2 * u) * 0.35 + u * u * 0.65;
        const settle = t > tLand ? -0.06 * Math.exp(-(t - tLand) / 0.12) * Math.cos((t - tLand) * 34) : 0;
        const my = pocket.mouthY(POCKET_X);
        const yRest = my + POCKET_PROUD - 0.734;
        const y = lerp(yRest + POCKET_DROP, yRest, fall) + settle;
        const zc = pocket.surfaceZ(POCKET_X) - GAP / 2;
        const local = V(POCKET_X, y, zc);
        const tilt = (1 - fall) * 0.12;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(POCKET_X, 6.5), tilt));
        phone.update(t, { pose: { pos: local.clone().add(POCKET_AT), quat: q }, hand: 0, room: 0, taps: [tLand] });
        pocket.update({ phoneLocal: local, light: phone.screen.avg.clone().multiplyScalar(1 / Math.max(0.02, Math.max(phone.screen.avg.r, phone.screen.avg.g, phone.screen.avg.b))), lum: 0.9 + 0.3 * breath });
        const C = POCKET_CAM[k];
        const drift = smooth(seg(t, b.pocket, b.city));
        pos = POCKET_AT.clone().add(C.pos).add(V(-0.15 * drift, 0.1 * drift, -0.25 * drift));
        tgt = POCKET_AT.clone().add(C.look);
        fov = C.fov;
        focus = pos.distanceTo(POCKET_AT.clone().add(V(POCKET_X, my, 0)));
        aperture = 0.05;
      } else if (shot === 'CHIP') {
        const SL = suggestLayout(CHIP_RECT);
        const L = SL.chip;
        const keys = typedKeys(SHARED.chorusChip.label, T.l6 - 0.05, CHIP_CPS, SL.keys);
        const thumb = t > keys[0].t - 0.42 ? phone.tapAt(t, [...keys, { x: L.x + L.w * 0.62, y: L.y + L.h / 2, t: T.ais }], THUMB_REST) : null;
        phone.update(t, { pose: CHIP_POSE, thumb, taps: [T.ais], rest: THUMB_REST, shake: 0.004, bright: 0.85, backdrop: 0, roomWindow: false });
        const fovC = P ? 34 : 26;
        // the window, framed in the shot's end camera (CHIP_CAM; placed after phone.update: the pose is set)
        {
          const Fe = phone.framing('screen', { fill: CHIP_CAM.fill[k], v: CHIP_CAM.aimY[k] / UI.h, fov: fovC });
          const ne = phone.restNormal();
          const re = new THREE.Vector3().crossVectors(phone.restUp(), ne).normalize();
          const de = Fe.pos.distanceTo(Fe.target);
          const se = re.multiplyScalar(-CHIP_CAM.shift[k] * de * Math.tan(THREE.MathUtils.degToRad(fovC / 2)) * (cin.W / cin.H));
          win.place(Fe.pos.clone().add(se), Fe.target.clone().add(se), Fe.fov, cin.W / cin.H, P, CHIP_WINDOW[k]);
        }
        const u = smooth(seg(t, b.chip, b.ripple));
        // ch2: start close on the RESOURCES widget and the news (it has grown all through v2), tilt down to the
        // chip as "AI involvement: none" types in
        const tilt = cfg.resources ? minJerk(seg(t, b.chip + CHIP_TILT.after, T.ais - CHIP_TILT.before)) : 1;
        // (the fill eases in log: an even zoom)
        const fill = cfg.resources ? Math.exp(lerp(Math.log(CHIP_RES.fill[k]), Math.log(CHIP_CAM.fill[k]), tilt)) : CHIP_CAM.fill[k];
        const aimY = cfg.resources ? lerp(CHIP_RES.aimY[k], CHIP_CAM.aimY[k], tilt) : CHIP_CAM.aimY[k];
        const F = phone.framing('screen', { fill, v: aimY / UI.h, fov: fovC });
        const n = phone.restNormal();
        const upv = phone.restUp();
        const rgt = new THREE.Vector3().crossVectors(upv, n).normalize();
        const dd = F.pos.distanceTo(F.target);
        const sh = rgt.multiplyScalar(-CHIP_CAM.shift[k] * dd * Math.tan(THREE.MathUtils.degToRad(fovC / 2)) * (cin.W / cin.H));
        pos = F.pos.clone().addScaledVector(n, -0.2 * dd * u * (cfg.resources ? 0 : 1)).add(sh);
        tgt = F.target.clone().add(sh);
        fov = F.fov;
        focus = pos.distanceTo(F.target);
        aperture = 0.03;
      } else if (shot === 'ONE') {
        const p0 = T.post[0];
        const tEnd = cfg.drift ? b.drift : T.end;
        const beatCut = !cfg.drift && p0 ? smooth(seg(t, p0.t1 + 0.1, T.end - 0.15)) : 0;
        // held up in front of you in bed, the window across the room behind it (the room's own window is off: the
        // NightWindow draws it, defocused)
        phone.update(t, { pose: 'lying', bright: 0.85 * (1 - 0.8 * beatCut), rest: THUMB_REST, shake: 0.004, backdrop: 0, roomWindow: false });
        const pull = ONE_PULL[cfg.id];
        const u = minJerk(seg(t, b.one + pull.delay, tEnd)) * pull.amount;
        const F0 = phone.framing('screen', { fill: P ? 1.35 : 1.9, v: 0.84, fov: P ? 34 : 26 });
        const E = oneEnd(phone, P);
        pos = F0.pos.clone().lerp(E.pos, u);
        tgt = F0.target.clone().lerp(E.target, u);
        fov = lerp(F0.fov, E.fov, u);
        focus = pos.distanceTo(phone.ptToWorld(UI.w / 2, UI.h * 0.78));
        aperture = lerp(0.02, E.aperture, u);
        // the window is framed for where this shot's pull ends
        const Ee = pull.amount;
        win.place(F0.pos.clone().lerp(E.pos, Ee), F0.target.clone().lerp(E.target, Ee), lerp(F0.fov, E.fov, Ee), cin.W / cin.H, P);
      } else if (inCity) {
        const lit = shot === 'CITY' || shot === 'CITY2' ? litAt(T, cfg, t) : cfg.lit;
        const W = (v: THREE.Vector3) => v.clone().add(CROWD_AT);
        if (shot === 'CITY') {
          const C = CITY_CAM[k];
          const u = smooth(seg(t, b.city, b.city2));
          pos = W(C.a.clone().lerp(C.b, u));
          tgt = W(C.look);
          fov = C.fov;
          aperture = 0.0;
        } else if (shot === 'CITY2') {
          const C = CITY2_CAM[k];
          const u = smooth(seg(t, b.city2, b.tool));
          const F = V(st.facade.x1, 0, st.facade.z);
          pos = W(F.clone().add(C.a.clone().lerp(C.b, u)));
          const wF = st.facade.x1 - st.facade.x0;
          tgt = W(V(st.facade.x1 + C.lookX * wF * 2, st.facade.h * C.lookY, st.facade.z));
          fov = C.fov;
          focus = 22;
          aperture = 0.08;
        } else if (shot === 'RIPPLE') {
          const C = RIPPLE_CAM[k];
          const u = smooth(seg(t, b.ripple, b.one));
          pos = W(C.a.clone().lerp(C.b, u));
          tgt = W(C.look);
          fov = C.fov;
          aperture = 0.0;
        } else if (shot === 'CRANE') {
          // one slow move up and back over the whole city, from the cut to the end
          const cr = minJerk(seg(t, b.crane, T.end));
          pos = W(CRANE_FROM[k].clone().lerp(DRIFT_CRANE[k], cr));
          tgt = W(CRANE_LOOK.from.clone().lerp(CRANE_LOOK.to, cr));
          fov = DRIFT_CAM[k].fov - 6;
          aperture = 0.0;
        } else {
          // the dolly along the tower's face: one slow move over the shot
          const C = DRIFT_CAM[k];
          const F = V(st.facade.x0, 0, st.facade.z);
          const d = minJerk(seg(t, b.drift, b.crane));
          const dolly = F.clone().add(C.a.clone().lerp(C.b, d));
          pos = W(dolly);
          tgt = W(V(dolly.x + C.ahead, dolly.y + 1.5, F.z));
          fov = C.fov;
          focus = dolly.z - F.z + 1;
          aperture = 0.08;
          // the bubbles: wave one pops window by window from the first post line's end; wave two all at once on
          // the second "I'm here for you."
          const p1 = T.post[1];
          st.driftWins.forEach((r, i) => {
            const f = crowd.windowFrame(r);
            const t0 = i < N_BUBBLES / 2 ? b.drift + 0.25 + i * 0.32 : (p1 ? p1.t0 : b.drift + 4) + (i - N_BUBBLES / 2) * 0.07;
            const kk = smooth(seg(t, t0, t0 + 0.32)) * (1 - smooth(seg(t, T.end - 1.2, T.end - 0.2)));
            const at = f.center.clone().addScaledVector(f.normal, 0.8).addScaledVector(f.up, f.size.h * 0.5 + 0.2);
            bubbles.update(i, { pos: at, normal: f.normal, right: f.right, up: f.up }, kk, BUBBLE.glow);
          });
        }
        crowd.update(cin, { t, lit, breath, taps: taps(T, cfg), exposure: 1 });
      }
      cin.shot(pos, tgt, { fov, focus, aperture });
      if (shot === 'ONE') {
        const p0 = T.post[0];
        const beatCut = !cfg.drift && p0 ? smooth(seg(t, p0.t1 + 0.1, T.end - 0.15)) : 0;
        win.update({ t, amt: 1 - 0.55 * beatCut, breath, aviation: aviationPulse(t) });
      } else if (shot === 'CHIP') {
        win.update({ t, amt: CHIP_WINDOW_AMT, breath, aviation: aviationPulse(t), aperture: CHIP_WINDOW_LENS });
      }
      if (shot === 'ORB') lap.update({ amt: LAP_AMT, aperture: LAP_LENS });
      // crowd.update reads the camera: do it again after the shot so the sky sits on this camera
      if (inCity) {
        const lit = shot === 'CITY' || shot === 'CITY2' ? litAt(T, cfg, t) : cfg.lit;
        crowd.update(cin, { t, lit, breath, taps: taps(T, cfg), exposure: 1 });
      }

      // grade
      const G = cin.grade;
      if (inCity) Object.assign(G, CROWD_GRADE);
      else Object.assign(G, ROOM_GRADE);
      if (shot === 'POCKET') G.dofFill = POCKET_FILL;
      if (shot === 'RIPPLE') G.bloom += 0.15 * c.cue.tap;
      G.bloom += 0.1 * kickSoft;
    },

    hud(ctx, t) {
      const st = ST.get(ctx);
      if (!st) return;
      const { T, crowd } = st;
      const shot = shotAt(T, cfg, t);
      if (shot !== 'RIPPLE') return;
      // the ✓ marks pop on the windows as they flash, and the tally counts the phones
      drawTapMarks(ctx.cin, crowd, st.markWins, taps(T, cfg), t, { lit: cfg.lit });
      const k = smooth(seg(t, T.just + 0.05, T.just + 0.3));
      const total = Number(cfg.tally.replace(/[^0-9]/g, '')) || 1000;
      const frac = clamp01((t - T.just) / Math.max(0.3, T.post[0] ? T.post[0].t0 - 0.15 - T.just : 1));
      const shown = Math.round(total * (1 - Math.pow(1 - frac, 2.2)));
      drawTally(ctx.cin, `${SHARED.chorusChip.chip.replace(' ✓', '')} · ${CHORUS_KIT.tally(shown.toLocaleString('en-US'))}`, k, { id: `mini/${cfg.id}/tally` });
    },

    samples: (ctx, t) => {
      const st = ST.get(ctx);
      if (!st) return 8;
      const s = shotAt(st.T, cfg, t);
      // (ONE: 16 lens samples, so the bedside lamp in front of the window defocuses smoothly)
      // (POCKET's fall: POCKET_BLUR.samples, so the falling screen blurs as one smear, not 8 stacked copies)
      if (s === 'POCKET' && t < st.T.pocket + POCKET_BLUR.after) return POCKET_BLUR.samples;
      return s === 'CITY2' || s === 'DRIFT' ? 12 : s === 'ONE' ? 16 : 8;
    },
    shutter: (ctx, t) => {
      const st = ST.get(ctx);
      if (st && shotAt(st.T, cfg, t) === 'POCKET' && t < st.T.pocket + POCKET_BLUR.after) return POCKET_BLUR.shutter;
      return 0.5;
    },

    lyrics(ctx, t): LyricLook {
      const st = ST.get(ctx);
      const P = ctx.cin.portrait;
      if (!st) return { ...CHORUS };
      // the spot of the shot the newest line is sung in, once nothing else is on screen (lyric-spot.ts)
      const shot = shotAt(st.T, cfg, spotTime(ctx.clock.lines, t, Object.values(bounds(st.T, cfg))));
      const lp = LYRIC_PLACE[shot];
      // clearFirst: a line and its echo overlap in the song; the next line waits for the last to rise clear (they crossed as ghosts, 52.5, 59.7)
      const look: LyricLook = { ...CHORUS, ...(ECHO_WITH_LEAD ? { echoWithLead: true } : { clearFirst: true }), place: P ? lp.p : lp.l, pulse: 0.45, x: !P && lp.x !== undefined ? lp.x : 0.5, width: !P ? lp.width : undefined };
      if (!AOC) return look;
      // the kit's arriveOnCut (lyric-spot.ts): the line after "in your pocket" waits for CITY, "Everybody knows..." for
      // CHIP (each pair of shots shares a spot); and the line before it is gone by that cut (`goneBy`, set round the cut:
      // with arriveOnCut alone it stayed and snapped up by 120-156 px on the cut frame, as far as its rise would have gone)
      const b = bounds(st.T, cfg);
      const cuts = [b.city, b.chip].filter(Number.isFinite);
      const near = cuts.find((c) => Math.abs(t - c) < AOC_GONE);
      return { ...look, arriveOnCut: cuts, ...(near !== undefined ? { goneBy: near } : {}), ...(nearCut(t, cuts) ? { wholeByFirst: true } : {}) };
    },
  };
}

void (null as unknown as Cinema);
