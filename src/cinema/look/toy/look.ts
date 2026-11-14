import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { frameShot, type CamPose } from '../../../show/stage/camera.ts';
import { OFFSTAGE, type StageState } from '../../../show/stage/blocking.ts';
import { ToyCharacter } from './character.ts';
import { FOLLOW, type FollowSample } from './follow.ts';
import { Performer, EYE_CHEAT, approxHeadPure, type PerformCtx, type PropHold } from './perform.ts';
import { CAMERAS, MARK_POS, MARK_SLOTS, SEATS, TABLE, ROOM, PENDANT, WINDOW, PROP_REST, KITCHEN, SOLIDS, PORCH, DOOR, DOORWAY, DRESSING, LOOK_AT, insideSolid, markSpot } from './set-layout.ts';
import { rng } from './set-tex.ts';
import { ENTRY_LIGHT } from './set-room.ts';
import { OPENINGS, leafMatrix, openness, type Opening } from './set-openings.ts';
import { vinyl } from './materials.ts';
import { night } from './set-night.ts';
import { CITY_LENS } from './set-city.ts';
import { APPROVED_PLANS, APPROVED_WIDES, APPROVED_RULES, approvedFor, holdsWide, type ApprovedPlan } from './look-approved.ts';
import { beforeRetime } from '../../../show/retime-map.ts';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { DIMS, FACE, type CharId } from './rig.ts';
import { HAND_BONES, PALM, handCapsules } from './hands.ts';

/**
 * THE DESIGNER TOY LOOK for the book scenes (src/show/stage/look.ts is the contract): toy-set's
 * kitchen (set.ts KitchenSet) and the vinyl cast (character.ts), acted by perform.ts from the
 * Blocking and the Director, shot with camera.ts frameShot on the set's master wide.
 *
 * Per sub-frame: approximate heads → the camera (for the eye-line cheat) → pose the cast → the final
 * camera on the posed heads → props in hand → the set (lights, clock, props) → eye light, the
 * laptop's glow on skin → the grade. Everything that cuts is chosen from frameT (f.shot already is).
 */

const CAST: Record<string, CharId> = { JUNE: 'june', FELIX: 'felix', OKAFOR: 'okafor', ADA: 'ada' };
/** look-dev: &toycam=wide|window|kitchen|door|hall|reverse forces one of the set's cameras */
const DEBUG_CAM = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toycamdebug');
/** `&toycamsub`: the final camera and the posed heads at every sub-frame (for steps inside a frame) */
const DEBUG_SUB = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toycamsub');
/** `&toyfollowtrace=t0,t1`: a wide's follow pan's inputs every 10 ms over t0..t1, once per shot */
const FOLLOW_TRACE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfollowtrace')?.split(',').map(Number);
const followTraced = new Set<number>();
/** `&toyfollowold`: a wide follows only when its middle pan loses every head entirely (A/B for the margin) */
/** look-dev: &toywidenold, the 9:16 wides' old widen limit (WIDE_WHOLE.widenPort) */
const WIDEN_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toywidenold');
const FOLLOW_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toyfollowold');
/** `&toysamples=<n>`: every frame at n sub-frames (A/B for STROBE); `&toystrobelog`: each frame's n in globalThis.__toySamples */
const STROBE_FIXED = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toysamples') ? Number(new URLSearchParams(location.search).get('toysamples')) : null;
const STROBE_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toystrobelog');
/**
 * LENS_CENTRED: the toy films' aperture samples centred on the lens axis (cinema.ts Lens.centred). STROBE picks each
 * frame's sub-frame count (4 to 48) and the depth of field is the same sub-frames' aperture samples, whose spiral's middle
 * moved with the count: a soft foreground stood up to a few pixels to one side or the other where the count changed for a
 * frame (10's OTS on Okafor at 25.97-26.03, n 4 -> 5 -> 4: Felix's foreground ear nudged). `&toylensold` plays the old
 * spiral
 */
const LENS_CENTRED = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('toylensold'));
/** `&toyplanlog`: each planned shot's plan in globalThis.__toyPlans (for diffing plans between builds) */
const PLAN_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toyplanlog');
/**
 * the shutter's sub-frames (ToyLook.prepare): neighbouring sub-frames at most `px` apart for any feature at a long side
 * of `ref` px (the release's 1080p, whatever the preview's size; under the strobe check's 3 px for the estimate's
 * error), from `min` to `max`. The scene is posed at `probes` moments across the shutter (5 missed a flick of the
 * fingers inside a quarter of it: 07's Felix at 15.03 s, 4.6 px a step at 20); a hand is followed by its
 * first `handPts` joints (every one of the five-finger hand's 16), each digit's tip (hands.ts handCapsules) and the palm's
 * far end, a held prop by its box's corners and its own
 * parts' points, `propPts` in all; a feature's travel
 * counted inside `edge` of the half-frame
 */
const STROBE = { px: 2.5, ref: 1920, min: 4, max: 48, propPts: 35, edge: 1.25, probes: 9, handPts: 16 };
/** `&toysidediff`: count, per shot, the frames the held side (SIDE_LOCK) changes (globalThis.__toySideDiff) */
const SIDE_DIFF = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toysidediff');
/** `&toyadjtry=<ang>`: with &toycamdebug, a single's plan cost broken down at that swing */
const ADJ_SET = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyadjset')?.split(';').map((x) => x.split(':').map(Number)) : undefined;
const ADJ_TRY = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyadjtry') !== null ? Number(new URLSearchParams(location.search).get('toyadjtry')) : null;
/** `&toysteady=0`: the camera on the posed heads as they are (A/B for STEADY) */
const NO_STEADY = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toysteady') === '0';
/** look-dev: &toyfollow=0 turns the cast's follow-through off (follow.ts: the hair's locks at rest) */
const NO_FOLLOW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfollow') === '0';
const FORCE_CAM = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycam') : null;
/** look-dev: &toypropdebug=<prop> logs where the set puts a prop each frame, and who holds it */
const DEBUG_PROP = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toypropdebug') : null;
/** look-dev: &toycam=x,y,z,tx,ty,tz[,fov] places a free camera (for checking contacts up close) */
const FREE_CAM = FORCE_CAM && /^[-\d.]+(,[-\d.]+){5,6}$/.test(FORCE_CAM) ? FORCE_CAM.split(',').map(Number) : null;
/** a head's height in world metres (camera.ts framings scale with it) */
const HEAD = 0.44;
/** the warm bounce off the lit table top into the faces (stylised fill, linear) */
const FILL = 0.55;
/** a screen's light on skin: a near-white cyan, gentle (the laptop's area light already lights the face) */
const SCREEN_ON_SKIN = { col: [0.55, 0.78, 1.0] as [number, number, number], laptop: 0.6, phone: 0.6 };
/**
 * a phone read in the hand lights the face from below and in front (lightCast): a soft, cool spot from the screen at
 * the face (`spot`: intensity at full glow, the cone's half-angle, penumbra, reach in m), aimed `aimDown` m under the
 * eyes so the chin, lips, lower cheeks and the underside of the nose take the most and the brow stays close to before,
 * its colour a cool white that keeps the skin's own brown; the skin's screen glow a trace of it (`skin`, its direction
 * turned `front` of the way to the lens); and a cool catchlight in each eye from the screen, in the iris he reads it
 * with (`catchFront` of the way toward the screen's own reflection), at `catch` × the glow. 11's close as Felix reads
 * the message
 */
const PHONE_GLOW = { spot: { i: 0.36, angle: 0.62, penumbra: 0.9, reach: 0.75, col: 0xc4d6ff }, aimDown: 0.07, skin: 0.25, front: 0.35, catchFront: 0.5, catch: 2.6 };
/** with the lamp on, the laptop's glow on June's skin (always at it) is this share of its dark-kitchen strength */
const LAPTOP_LIT = 0.3;
/** the street's sodium glow on the window-side cheek in the dark kitchen (June, at the laptop, a little warmer) */
const CITY_KICK = 0.25;
const CITY_KICK_JUNE = 0.35;
/**
 * skin exposure parity: how much lamp light a face gets, modelled like the set's own spots (read from the set: each
 * one's place, its aim, its cone and penumbra as three.js attenuates them): a falloff by distance (1 / (1 + (d/ref)²)),
 * the spot's cone round its AIM (the pendant leans 8 cm toward Felix: his seat sits well inside its cone, June's at
 * its softer edge, about 1.8× apart), and how squarely the face's front meets the light (`faceTilt` lifts the face
 * normal toward the lamp; `wrap` is the floor of that term). The reference is a face seated at the table (the mean of
 * the two seats). Where a face gets less (June's seat, standing at the table above the cone, the counter, the entry),
 * the shortfall × k becomes a soft lamp-warm key on the skin from the camera side tilted up (`up`), leaning toward the
 * lamp's side; it lights the skin's own colour (materials.ts toyKey). Where a person sits or stands in more of it
 * (Felix's seat; judged over their hips at head height, whole-head, so a turn or a lean of the head never swings it),
 * the skin is flagged: its share of the lamps' direct light drops to (ref + floor·ref) / (level + floor·ref) (`floor`
 * stands for the room's other direct light on the face, which the flag also takes), never under `flagMin`. The lamps
 * are the pendant, the entry light and the kitchen's work light, each at its strength beside the pendant's (set.ts
 * LIGHT). Measured (lit cheeks, linear Y): 04's closes and singles 0.33–0.37 both, 01's first frame 0.44 / 0.43 (June at
 * the door was 0.11 beside Felix's 0.27). So the family reads one brown wherever they stand, and the lamp-lit face keeps
 * its colour instead of washing out to pale peach.
 */
/**
 * the grey hour's daylight on the skin (set-night: the window's light up nearly fourfold, the room's sky light threefold,
 * until the dawn's sun takes over): a face by the window (full within `near` m of the glass, gone by `far`) takes `direct`
 * less of the direct light on its skin, and the warm key from the camera side is `key` less where the camera stands on
 * the window's side of the face (the key and the window then light the same cheek). 18 at 6:09 read 0.50-0.54 at the
 * window and 0.47-0.52 seen from it, the skin paling toward peach, against 0.34-0.40 elsewhere; now 0.36-0.42 in its own
 * hue (17 at 5:51, its faces at the table, 0.01-0.02 darker). Only 17 and 18 and their sides are in the grey hour.
 * `&toyskinday=direct,key[,far]` overrides (look-dev)
 */
const SKIN_DAY_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyskinday')?.split(',').map(Number) : undefined;
const SKIN_DAY = { direct: SKIN_DAY_Q?.[0] ?? 0.7, key: SKIN_DAY_Q?.[1] ?? 0.9, near: 0.6, far: SKIN_DAY_Q?.[2] ?? 3.2 };
/**
 * the dawn (19 at 6:38): the sun's beam through the window lights the face it reaches (Felix at his seat, 0.42-0.50);
 * a face in its shade (June, the window behind her) read 0.28-0.33 beside him in alternating closes, two skin tones.
 * Out of the beam the warm key from the camera side takes `k` more (× the dawn), June's closes about a fifth under his,
 * the sun still his. 0.8 → 1.2 (2026-10-18): pixar-face's skin shading (76097ac1) took June's dawn closes 0.44 → 0.39
 * (Felix 1.22× → 1.36× her); at 1.2 about 0.44 again. `&toyskindawn=k` overrides (look-dev)
 */
const SKIN_DAWN_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyskindawn') : null;
const SKIN_DAWN = { k: SKIN_DAWN_Q !== null ? Number(SKIN_DAWN_Q) : 1.2 };
/**
 * THE CLOSE-UP LIGHT (Pixar's face light; critic r8's "face lighting"). In a shot on a face (close, single, OTS) its subject:
 * - takes `direct` of the lamps' direct light on the skin (the lamp above the table lit every seated face flat from the
 *   front, and the hair's shadow cut a hard line down a face bowed across it: Felix at 01 93.3, portrait);
 * - gets a soft key made up on the skin from the lamp's side of the lens (the light the hair and clothes show), `lead` rad
 *   further round than the face's own turn toward that side (between `min` and `max` rad from the lens), `pitch` up, at `k`
 *   x the face's lamp level (wrapped in the skin shader): a face turned to the lamp is short-lit, the cheek toward the lens
 *   in a soft shade with the terminator on the cheekbone; a face turned away is broad-lit, its far side in the shade.
 *   (Keyed from the side the face turns to instead, 01's close of June at 15 s went flat: the key fought the lamp)
 * - gets a rim from behind: a soft panel (`w` x `h` m, an area light) `dist` m from the head, `yaw` rad off straight behind
 *   toward the side away from the key, `pitch` up, facing the head, at luminance `i` and a warm `col`, that parts the hair,
 *   the cheek's edge and the shoulders from the wall. (As a spot, a point, its gloss on the hair was a hard white line that
 *   clipped along the silhouette, 19 54 portrait: the director, 2026-10-18; a panel spreads it into a warm band). It is a
 *   real light (three.js has no light linking), so it lights whatever faces it: at 1.1 m with a 0.5 m panel it lit the room
 *   on the camera side, the table and the floor in every shot on a face (14's kettle moment under a fixed camera brightened
 *   25% at the cut to Felix's OTS: critic r9). Near and small with the same solid angle at the head (dist 0.55, w and h
 *   0.25: the same light on the hair, about a quarter of the spill on the room);
 * - has its catchlight on the key's side.
 * The key's side (and the rim's, opposite) is the lamp's side of the lens averaged over the moments the camera's STEADY
 * follow averages (the subject's posed eyes on its grid, its Gaussian weights): a head that crosses the lamp's line
 * mid-shot swings the key across the face over about a third of a second instead of jumping it in a frame (a hard switch on
 * the side flipped it in 16's sitting close of June between 6.35 and 6.60, the one such flip in 01, 02, 06, 10, 12, 14, 16
 * and 19); a head that stays on one side of the line, however near, keeps it whole, as before.
 * All of it scales with the lamp's level (set.ts lampNow, eased through a switch, so a close across the switch doesn't pop):
 * the dark kitchen's moonlit closes keep their light. The key gives back what the cut
 * takes, at the face's own lamp level (a face far from the lamp loses little and gets little). Tuned with skinpar.mts on the
 * closes of 01, 14, 16 and 19 (2026-10-18, both aspects): the lit cheeks within about 10% of before, the family closer (01
 * Felix 0.89 -> 0.94x June; 19's dawn 1.20 -> 1.00x), the far cheek darker against the lit one (19 54 1.00 -> 0.70, 01 106
 * 0.91 -> 0.78, 14 28 0.86 -> 0.77, 16 0.8 -> 0.7, 06 16.9 0.71 -> 0.49), the hair parted from the dark wall.
 * `&toyclose=0` turns it off; `&toyclose=direct,k,rim` overrides the three levels, `&toyclosedir=lead,pitch` the key's
 * angles, `&toycloserim=w,h[,dist]` the rim panel's size and distance (look-dev A/B)
 */
const CLOSE_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyclose') : null;
const CLOSE_OFF = CLOSE_Q === '0';
const CLOSE_QV = CLOSE_Q && CLOSE_Q.includes(',') ? CLOSE_Q.split(',').map(Number) : null;
const CLOSE_RIM_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycloserim')?.split(',').map(Number) : undefined;
const CLOSE_DIR_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyclosedir')?.split(',').map(Number) : undefined;
/**
 * THE R3 LIGHT (anim-r3: the cast lit and lensed toward the reference film, ref/anim-ref). `&toyr3=0` plays the look as it
 * was before the round (every R3 constant below falls back to its old value): the before of any pair.
 * - R3_CLOSE: the close-up light with more shape. The skin takes less of the room's flat direct light (`direct`), the key
 *   comes from further round to the lamp's side (`lead`, `min`) and higher (`pitch`) at `k`, so the cheek toward the lens
 *   falls into a soft shade (the reference's short lighting: June at ref_030, Felix at ref_017); the rim behind the head is
 *   the night's cool blue (`rimCol`, the window and the sky; warm before, it read as more lamp) at `rim`, so hair and
 *   shoulders part from the dark walls in the film's warm-key / cool-rim scheme; by the dawn and the day it is the old
 *   warm one (R3_RIM_DAY). The shade side of the face takes a cool blue fill from the side away from the key (`cool`,
 *   R3_COOL, at night with the lamp on and no screen lighting the face): the film's blue lives in the shadows.
 * - R3_GRADE: the film tone curve over the old one (`film`, cinema.ts LookOptions): deeper darks that keep their colour
 *   (`toe`), a real shoulder so foreheads and the cardigan roll off instead of clipping, and `sat` to hold the skin's
 *   orange where the curve enriches the mids; only lamps, practicals and glints bloom (`bloomAt`, scene light: at the
 *   engine's 0.8 every lit face and the cardigan wore an orange haze against the dark walls, the "muddy" read).
 *   `&toyr3grade=film,contrast,toe,sat,bloomAt` overrides (look-dev).
 * - R3_LENS: the lens's views melted into one soft disc (`fill`, cinema.ts dofFill; at 4 sub-frames the out-of-focus
 *   kitchen and the city lights stood as four sharp copies), and a wider aperture on a face (the lens's radius in m:
 *   `close` 0.0042 before, `single` and `ots` 0.0036, `two` 0.0024): the kitchen and the city behind a close melt into
 *   soft discs, the face from the nose to the ear stays within a few pixels of sharp.
 *   `&toyr3lens=fill,close,single,ots,two` overrides.
 */
const R3_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3') : null;
const R3_OFF = R3_Q === '0';
const R3_RIM_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3rim')?.split(',').map(Number) : undefined;
const R3_CLOSE = R3_OFF
  ? { direct: 0.5, k: 0.45, lead: 0.5, min: 0.6, pitch: 0.35, rim: 35, rimCol: 0xffc9a0, cool: 0, rimYaw: 0.5, rimDist: 0.55, rimSize: 0.25 }
  : { direct: 0.22, k: 0.9, lead: 1.05, min: 0.8, pitch: 0.45, rim: R3_RIM_Q?.[0] ?? 62, rimCol: 0xa8c0ff, cool: R3_RIM_Q?.[2] ?? 0.35, rimYaw: R3_RIM_Q?.[1] ?? 0.26, rimDist: 0.3, rimSize: 0.136 };
/**
 * the cool fill in the shade of a close (R3_CLOSE.cool x this, on the skin's glow channel, which keeps its colour).
 * r3:light2: it comes from behind the face's shade side (`front` under 0: a normal that faces the lens takes none), and
 * the rim's panel stands nearer the lens's axis behind the head (`rimYaw` 0.26 rad off straight behind, 0.5 before) at
 * `rim` 62 (85): with the fill from in front at 0.8 and the panel 29 deg round, the nose's flank and tip took the blue
 * (June's nose tip mauve, a pale blue-white line down Felix's nose: 01 at 41 and 46). Now the hair, the ear, the jaw's
 * edge and the shoulders take the rim; the front of the face keeps the lamp's colour. `&toyr3rim=rim,yaw,cool,front`.
 * The panel also stands nearer the head and smaller (`rimDist` 0.3 m, `rimSize` 0.136 m; 0.55 and 0.25 before): the same
 * solid angle at the head, a third of the spill beyond it. At 0.55 m it washed the table top in front of a seated subject
 * blue-white (the "blown out" table under Felix's hands, 01 at 12 and 17). `&toycloserim=w,h,dist` to try.
 */
const R3_COOL = { col: [0.16, 0.27, 0.6] as [number, number, number], side: 0.93, up: 0.1, front: R3_RIM_Q?.[3] ?? -0.3 };
/** the rim's colour by day (the dawn's sun and the day's window are warm: a blue rim there read as blue hair, 19 at 54) */
const R3_RIM_DAY = 0xffc9a0;
const R3_GRADE_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3grade')?.split(',').map(Number) : undefined;
const R3_GRADE = { film: R3_GRADE_Q?.[0] ?? 0.6, contrast: R3_GRADE_Q?.[1] ?? 1.35, toe: R3_GRADE_Q?.[2] ?? 0.6, sat: R3_GRADE_Q?.[3] ?? 0.92, bloomAt: R3_GRADE_Q?.[4] ?? 1.2 };
const R3_LENS_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3lens')?.split(',').map(Number) : undefined;
const R3_LENS = { fill: R3_LENS_Q?.[0] ?? 1.2, close: R3_LENS_Q?.[1] ?? 0.012, single: R3_LENS_Q?.[2] ?? 0.009, ots: R3_LENS_Q?.[3] ?? 0.008, two: R3_LENS_Q?.[4] ?? 0.004 };
/**
 * R3_FRAME: the shots on a face re-framed for the round's proportions (r3-body: heads 0.78-0.80 of the toy's, the eye
 * level held). Every plan, pin and search still frames the head it knew; the played camera then takes a longer lens (the
 * tangent of its half-angle / `zoom`, by the share the subject's head is smaller than the toy's (DIMS.headScale), the
 * camera where it was: no nearer, so no wide-angle bulge) and tilts down until the
 * subject's calm eyes (CALM's rest, what the camera itself follows, so the frame is as still as before) sit `eyes` of the
 * frame's height from its top: the reference's closes hold the eyes on the upper third with a little headroom and the
 * shoulders in (ref_030, ref_017). The tilt only raises the picture, by at most `max` of the frame, and stops where the
 * calm crown would come within `head` of the top edge. 9:16 closes and singles are sized by height (portraitSingle): there
 * the frame ends `below` m under the eyes (0.62 and 0.95 before; at 0.5 and 0.78 the narrow frame cut the hands of a
 * gesture, 01 at 84), no zoom.
 * `&toyr3frame=0` off; `&toyr3frame=zoomClose,zoomSingle,zoomOts,eyes,head` (landscape) to try.
 */
const R3_FRAME_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3frame') : null;
const R3_FRAME_QV = R3_FRAME_Q && R3_FRAME_Q.includes(',') ? R3_FRAME_Q.split(',').map(Number) : null;
const R3_KNOT_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3knot') : null;
const R3_KNOT_QV = R3_KNOT_Q && R3_KNOT_Q.includes(',') ? R3_KNOT_Q.split(',').map(Number) : null;
const R3_FRAME = {
  off: R3_OFF || R3_FRAME_Q === '0',
  zoom: { close: R3_FRAME_QV?.[0] ?? 1.12, single: R3_FRAME_QV?.[1] ?? 1.12, ots: R3_FRAME_QV?.[2] ?? 1.1 } as Record<string, number>,
  eyes: { land: R3_FRAME_QV?.[3] ?? 0.36, port: 0.34 },
  head: { land: R3_FRAME_QV?.[4] ?? 0.035, port: 0.04 },
  max: 0.13,
  below: { close: 0.55, single: 0.86 },
  /**
   * a top-knot: hair more than `min` over the cranium's top (m, head space). r3:light2: the knot stays whole in the
   * frame. The lens is `zoom` times as long as the others' (looser: the head with its knot is a taller subject), the
   * headroom counts the knot's top, and the frame may tilt up for it until the eyes are `eyes` from the top (16:9; the
   * frame's top grazed the knot in every close of June: 01 at 41, 46, 60). `keep` is the old rule (the headroom counted
   * only that much of the knot, so the frame cut it): `&toyr3knot=0` plays it; `&toyr3knot=zoom,eyes` to try.
   */
  knot: { min: 0.075, keep: 0.03, whole: R3_KNOT_Q !== '0', zoom: R3_KNOT_QV?.[0] ?? 0.84, eyes: R3_KNOT_QV?.[1] ?? 0.44 },
  /** a 9:16 over-the-shoulder's zoom (the narrow frame cuts a gesture's hands at 1.1) */
  otsPort: 1.04,
  /**
   * r3:light3: an over-the-shoulder whose longer lens cuts the foreground head in half plays on the plan's own lens. The
   * other's head (a ball of `r` m) shows a share of its width inside the frame; between `out` and `whole` the frame's edge
   * runs through the face (08 at 2 and 6, 13 at 26: half of June's face at the frame's edge in Felix's mediums, where the
   * plan's lens holds most of her head as a foreground). Once per shot, from the pull's samples: where the round's lens
   * cuts it at `most` of them and the plan's own lens at `gain` fewer, the shot keeps the plan's lens (ShotPlan.otsOwn);
   * the tilt for the eyes stays. `&toyr3ots=0`: every OTS on the round's lens.
   */
  otsCut: { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('toyr3ots') !== '0', r: 0.105, out: 0.1, whole: 0.72, most: 0.5, gain: 0.4 },
};
/**
 * R3_PULL: a close or single in 16:9 stands back on a longer lens. The plans put a close 1.25 m from the face on a 45 mm
 * lens (as a 35 mm film frame's), and where they dollied in to clear something, 0.9 m on a 31 mm (01's close of Felix at
 * 9.23): a head that near bulges toward the lens. The played camera steps back along its own axis by `pull` and narrows its
 * lens by the same factor, so the subject keeps its size and place in the frame, the background comes forward and softens,
 * and the face flattens toward the reference's portrait lenses: toward `lens` (the vertical angle, deg: close 21, a 65 mm;
 * single 24, a 56 mm), at most `max` times the distance. Chosen once per shot (ShotPlan.pull) from poses sampled across it
 * (`checks`, as the plans are: the same for every render worker): the furthest step back, of `steps`, that at every sample
 * stays where keepInRoom and keepOutOfSolids leave it, `gap` m off the other's body, and brings no more of the other, of
 * their props, of the furniture near the lens, of the coats or of the box over the face into the frame than the plan's own
 * camera has. With it, once per shot: `rise` (a camera under an upturned face comes up), `read` (a reader's close plays as
 * a medium, as far as the step back then brings the lens to `read.lens` deg or under) and `swings` (round the subject where
 * straight back is blocked). `&toyr3pull=0` off; `&toyr3pull=close,single,max` to try.
 */
/** look-dev: `&toyr3read=other,props`: how much more of the other (share of the frame) and of their props (intrusion) a reader's medium may take in as a soft foreground (R3_PULL.read.other, .props; `&toyr3read=0,0`: none) */
const R3_READ_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3read')?.split(',').map(Number) : undefined;
const R3_PULL_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3pull') : null;
const R3_PULL_QV = R3_PULL_Q && R3_PULL_Q.includes(',') ? R3_PULL_Q.split(',').map(Number) : null;
const R3_PULL = {
  off: R3_OFF || R3_PULL_Q === '0',
  lens: { close: R3_PULL_QV?.[0] ?? 21, single: R3_PULL_QV?.[1] ?? 24 } as Record<string, number>,
  max: R3_PULL_QV?.[2] ?? 1.7,
  steps: [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12],
  checks: [0.02, 0.26, 0.54, 0.81, 0.99],
  gap: 0.45,
  /**
   * the low close: a seated subject looking up at someone standing shows the lens the underside of the face (01's close of
   * Felix at 9.23: his face pitched up 17 deg at June, the camera at his own head height, looking up his nose). Where the
   * face's pitch is more than `allow` rad above the line to the lens (the samples' mean), the camera rises until it is
   * within `allow`, at most `max` m (the furthest of `steps` of it that stays clear), aimed where it was
   */
  rise: { allow: 0.1, max: 0.5, least: 0.04 },
  /**
   * a reader's close plays as a medium: where the subject holds a page or a phone up (pageWeight) at half the samples or
   * more, the lens widens about the eye-line until the lower hand sits `hand` of the frame's height from the top, at most
   * `max` times (the reference's ref_017: head, shoulders, both hands and the letter in the frame), as far as the step back
   * then brings the lens to `lens` deg or under. Such a medium may take in a little of the other and of what they hold as a
   * soft foreground at the frame's edge (`other` more of the frame, `props` more intrusion than the plan's camera has): in
   * 01's close of Felix at 9.23 June stands with her box beside the lens's axis, and with none allowed the camera stayed
   * 0.9 m from him on a 31 mm; with it, 1.6 m on a 45 mm, her sleeve and the box's corner soft at the lower left
   */
  read: {
    hand: R3_READ_Q?.[2] ?? 0.88, max: R3_READ_Q?.[3] ?? 1.8, lens: R3_READ_Q?.[4] ?? 54, other: R3_READ_Q?.[0] ?? 0.02, props: R3_READ_Q?.[1] ?? 1.25,
    /** the reader no further than this from the frame's middle (a share of its width): the lead room the plan gave him let the other's props into the frame's edge */
    centre: R3_READ_Q?.[8] ?? 0.07,
    /** the steps back tried, furthest first */
    backs: [1.7, 1.55, 1.4, 1.3, 1.2, 1.1],
    /** the camera at the reader's eye level (`over` m above it), at most `drop` m under the plan's; `tilt`: how far the frame may tilt down for the hands (R3_FRAME.max for the rest) */
    level: R3_READ_Q?.[7] !== 0, over: 0.02, drop: 0.25, tilt: 0.2,
    /** r3:light2: a reader's medium tilts down until the calm crown is R3_FRAME.head from the top (the eyes' aim `eyes`): the hands and the page stay in */
    eyes: R3_READ_Q?.[6] ?? 0.2,
    /** the lenses tried, as shares of the wider lens the hands ask for */
    tries: [1, 0.85, 0.7, 0.6, 0.5, 0.35, 0.2],
    /**
     * r3:light2: first the clean medium (ref_017: him alone). The swings of `swings` are tried with the other's share of
     * the frame at `clean` or under and none of what they hold in it (01's close of Felix at 9.23 played with June's box
     * and sleeve as a large soft mass at the frame's left and his hands cut at the bottom: `hand` 0.9 -> 0.84, `max` 1.6
     * -> 1.8, `lens` 36 -> 40). Only where no swing is clean does the soft foreground (`other`, `props`) come back.
     * `&toyr3read=other,props,hand,max,lens,clean` (clean 0: the search as before).
     */
    clean: R3_READ_Q?.[5] ?? 0,
    swings: [0, 0.2, 0.3, 0.45, 0.6],
  },
  /**
   * where straight back is blocked (the other stands beside the lens's axis and would come into the frame: June and her
   * box in 01's close of Felix at 9.23), the camera may first swing this far round the subject, away from the other (rad;
   * the smallest that buys `gain` more step back), while it still sees the face within `face` rad of square at most
   * samples
   */
  swings: [0, 0.25, 0.45],
  gain: 0.12,
  face: 1.0,
  /**
   * r3:light3: a camera this rule moves (the step back, the swing, the rise) stays inside the room: `wall` m off every
   * wall (the nets under the plans, keepInRoom and keepOutOfSolids, leave a camera where it is when its aim is itself
   * within their margin of a wall: 18's singles of Felix at the window swung and stepped back through the back wall, and
   * played from outside it), clear of every solid (camClear), and with no more of its line to the subject's head through
   * a wall or a solid than the plan's own camera has (`sight`: the line stops `head` m short of the head; within `near` m
   * of the lens a solid counts from `pad` m off). Checked at the pull's samples and then across the whole shot (`every`
   * s and its start, middle and end): where the chosen camera fails anywhere, the largest step of `steps` that fits, and
   * failing those the plan's own camera (pull 1, no swing, no rise), which is the camera as before the round.
   * `&toyr3safe=0`: the rule as before (for a before of the sweep, tools/toycam/roomsweep.mts).
   */
  wall: 0.25,
  sight: { head: 0.3, near: 0.5, pad: 0.1, step: 0.04 },
  /**
   * r3:light3: nor does it bring the other's head in at the frame's side: no more of that head (a ball of `r` m), across,
   * inside the frame than the plan's own camera has (`more` over it), or under `least` (03's singles of Felix at 37.71
   * and 45.54, swung and stepped back, played with half of June's face at the frame's edge: the other's body share,
   * otherRayShare, hardly counts a head at the edge)
   */
  head: { r: 0.12, more: 0.02, least: 0.03 },
  every: 1.5,
  safe: typeof location === 'undefined' || new URLSearchParams(location.search).get('toyr3safe') !== '0',
};
/** r3:light3: a camera R3_PULL moved is inside the room, `wall` off its walls, and clear of every solid */
function r3Inside(c: CamPose) {
  const w = R3_PULL.wall, p = c.pos;
  return p.x >= ROOM.left + w && p.x <= ROOM.right - w && p.z >= ROOM.back + w && p.z <= ROOM.front - w && camClear(p, c.target);
}
/** r3:light3: the share of a head (a ball of `r` m at `b`), across, that is inside the frame of `c` (0: none of it) */
function headInFrame(c: CamPose, b: THREE.Vector3, aspect: number, r: number) {
  const e = b.clone().applyMatrix4(camOf(c, aspect).matrixWorldInverse);
  if (e.z > -0.05) return 0;
  const tanV = Math.tan((c.fov * Math.PI) / 360);
  const x = e.x / -e.z / (tanV * aspect), y = e.y / -e.z / tanV, rx = r / -e.z / (tanV * aspect), ry = r / -e.z / tanV;
  if (Math.abs(y) > 1 + ry) return 0;
  return Math.max(0, Math.min(1, x + rx) - Math.max(-1, x - rx)) / (2 * rx);
}
/** r3:light3: how much (m) of the line from a lens at `p` to a head at `a` lies outside the walls or inside a solid */
function sightBlocked(p: THREE.Vector3, a: THREE.Vector3) {
  const S = R3_PULL.sight;
  const d = a.clone().sub(p);
  const L = d.length();
  let blocked = 0;
  for (let t = 0; t < L - S.head; t += S.step) {
    const x = p.x + (d.x * t) / L, y = p.y + (d.y * t) / L, z = p.z + (d.z * t) / L;
    if (x <= ROOM.left || x >= ROOM.right || z <= ROOM.back || y >= ROOM.ceiling || y <= 0 || insideSolid(x, y, z, t < S.near ? S.pad : 0.02) !== null) blocked += S.step;
  }
  return blocked;
}
/**
 * R3_WIDE (r3:light2): a little of the close's key in the wides and two-shots. There the skin takes `direct` of the lamps'
 * flat light and the share it gives up comes back as a made-up key from the lamp's side of the lens (CLOSE_LIGHT.key's
 * direction; `k` over 1 - `direct` as in the closes, so the exposure holds): the faces at the table read with a lit side
 * and a shade side instead of flat. The side follows the lamp's place in the frame smoothly (`soft`: no pop as someone
 * walks across the lamp's line). The room, the clothes and the hair are untouched. `&toyr3wide=0` off;
 * `&toyr3wide=direct,k` to try.
 */
const R3_WIDE_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyr3wide') : null;
const R3_WIDE_QV = R3_WIDE_Q && R3_WIDE_Q.includes(',') ? R3_WIDE_Q.split(',').map(Number) : null;
const R3_WIDE = { off: R3_OFF || R3_WIDE_Q === '0', direct: R3_WIDE_QV?.[0] ?? 0.7, k: R3_WIDE_QV?.[1] ?? 0.35, soft: 0.2 };
const CLOSE_LIGHT = {
  direct: CLOSE_QV?.[0] ?? R3_CLOSE.direct,
  key: { k: CLOSE_QV?.[1] ?? R3_CLOSE.k, lead: CLOSE_DIR_Q?.[0] ?? R3_CLOSE.lead, min: R3_CLOSE.min, max: 1.25, pitch: CLOSE_DIR_Q?.[1] ?? R3_CLOSE.pitch },
  rim: { i: CLOSE_QV?.[2] ?? R3_CLOSE.rim, yaw: R3_CLOSE.rimYaw, pitch: 0.3, dist: CLOSE_RIM_Q?.[2] ?? R3_CLOSE.rimDist, w: CLOSE_RIM_Q?.[0] ?? R3_CLOSE.rimSize, h: CLOSE_RIM_Q?.[1] ?? R3_CLOSE.rimSize, col: R3_CLOSE.rimCol },
};
/**
 * RIM_CLEAR: the close-up rim's panel stays out of the furniture. It stands `dist` behind the head wherever the furniture
 * is, and a head near the fridge, the shelves or the hood put it inside them: in 15's single of Felix at the stove
 * (3.4-10.6) it stood 4-5 cm inside the freezer's front corner, and its glow on the door's rounded edge was a hot white
 * streak beside his head through the whole shot. Now, where the panel (its middle, corners and edge middles) would come
 * within `clear` of a piece of furniture (SOLIDS but the chairs and the freezer's swing), it comes in along its line toward
 * the head to stand that far clear, and shrinks with the distance: the same solid angle at the head, so the same light on
 * the hair and the cheek's edge, and no panel in the set. Never nearer than `min`. The room's walls don't count: a panel
 * behind a wall lights nothing on the wall's face (an area light lights only what faces it). `&toyrimclear=0` turns it off,
 * `&toyrimlog` lists the frames it acts on (globalThis.__toyRimLog: t, actor, the panel's distance, the piece)
 */
const RIM_CLEAR = { off: typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyrimclear') === '0', clear: 0.04, min: 0.2 };
const RIM_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('toyrimlog');
/** the skin's fill with the lamp off (EXPOSE's key channel, from the camera side): a cool white, at `k` */
const DARK_FILL = { col: [1.0, 0.86, 0.78] as [number, number, number], k: 0.85 };
const EXPOSE = { ref: 0.9, faceTilt: 0.35, wrap: 0.25, k: 12.5, up: 0.4, lampSide: 0.5, col: [1.0, 0.68, 0.48] as [number, number, number], floor: 2.0, flagMin: 0.55 };
/**
 * the warm key's gain on a face standing at a chair (EXPOSE_GAIN): the face rises above the pendant's cone, so the model
 * reads no lamp on it and gives the full key, but the shade's glow still lights it. At 1, June standing at her chair read
 * pale beside Felix (01 at 37.37: 0.38 to his 0.33, the critic's "June paler"; 13's Felix standing 1.08x June); at 0.8,
 * 01 0.98x, 13 1.03x, 16's sit 1.00x (pixar-keeper, 2026-10-17)
 */
const CHAIR_STAND_GAIN = 0.8;
/** the warm key's gain on a face at the open freezer (EXPOSE_GAIN `freezer-handle`; 0.85 with it shut): 05's Felix */
const FREEZER_OPEN_GAIN = 0.98;
/**
 * where the room around a face gives the key less (or more) help than the model expects, measured: the key × `gain`
 * within `r` of the spot (eased out to 2r). The counter has the lit tiles and the work light round it; just inside the front door
 * there is only the entry light overhead and dark walls, so the same shortfall needs about twice the key (01's first
 * frame: June at the door read half as bright as Felix under the lamp)
 */
const EXPOSE_GAIN: { name: string; x: number; z: number; r: number; gain: number; direct?: number; shut?: number; opening?: Opening }[] = [
  { name: 'door', x: 1.82, z: -0.7, r: 0.6, gain: 2.0 },
  // at the door's latch side (holding it half open in 10), lit from the landing and seen from there: under the door spot's
  // key (Felix read 0.60-0.63 there against June's 0.32-0.36 and Okafor's 0.40-0.46). `shut`: the gain with the front door
  // shut (eased to `gain` as it opens to half): the landing's light goes with the door, and at 0.78 Felix's close after
  // he shut it read 0.32 against June's 0.36 (10 at 35.9 s)
  { name: 'door-handle', x: MARK_POS['door-handle'].x, z: MARK_POS['door-handle'].z, r: 0.22, gain: 0.78, shut: 0.85 },
  // standing at the table, just outside the pendant's cone: the lit table top and the shade's glow do half the key's work
  // (and the shade right overhead lights a standing face more than the model's cone says: its direct light on the skin
  // at 0.78; 08's Felix standing at the table read 0.55 against June's 0.46)
  // (`direct` 0.78 → 0.5, 2026-10-18: with the Pixar pass's faces, June standing at the table read 0.48 against her own
  // 0.35 seated and Felix's 0.33 (01 at 15 s); at 0.5, 0.38, and 08's Felix standing there 0.91x June)
  ...MARK_SLOTS.table.map(([x, z], i) => ({ name: i ? `table-${i + 1}` : 'table', x, z, r: 0.35, gain: 0.55, direct: 0.5 })),
  // standing up at a chair, just outside the cone like the table spot: the shade's direct light on the skin at 0.62 (13's
  // Felix standing at his chair read 0.44-0.47 against June's 0.40-0.41 seated), and the key at `CHAIR_STAND_GAIN`
  ...(['chair-june', 'chair-felix'] as const).map((id) => ({ name: `${id}-stand`, x: SEATS[id].hip[0], z: SEATS[id].hip[2], r: 0.3, gain: CHAIR_STAND_GAIN, direct: 0.62 })),
  // at the freezer: the open freezer's light and the lit fridge front and tiles. `shut` (0.85) with the freezer shut, as
  // at the stove beside it (14's kettle); open, `gain`: at 0.85 05's Felix eating out of it read 0.80-0.84x June (0.32
  // against her 0.38 through 1.7-43; the close light's turned key took a few points more), at FREEZER_OPEN_GAIN about 0.9x
  { name: 'freezer-handle', x: 1.47, z: -1.32, r: 0.3, gain: FREEZER_OPEN_GAIN, shut: 0.85, opening: 'freezer' },
  // at the window (both slots, wherever the set puts them): the window's own light and the moon on faces turned to
  // each other along it
  ...MARK_SLOTS.window.map(([x, z], i) => ({ name: i ? `window-${i + 1}` : 'window', x, z, r: 0.3, gain: 0.8 })),
];
// look-dev: &toyexpgain=chair-june-stand:0.7:0.62,table:0.5 overrides a spot's gain (and its direct factor)
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('toyexpgain') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [name, g, d] = kv.split(':');
    for (const e of EXPOSE_GAIN.filter((x) => x.name === name)) {
      e.gain = Number(g);
      if (d !== undefined) e.direct = Number(d);
    }
  }
/** the lamps' direct light on a face's skin at this spot (EXPOSE_GAIN `direct`, 1 elsewhere), eased out over its radius */
function exposeDirect(eye: THREE.Vector3) {
  let g = 1;
  for (const e of EXPOSE_GAIN) {
    if (e.direct === undefined) continue;
    const k = 1 - smooth01((Math.hypot(eye.x - e.x, eye.z - e.z) - e.r) / e.r);
    if (k > 0) g = Math.min(g, 1 + (e.direct - 1) * k);
  }
  return g;
}
/** the key's gain at a face (EXPOSE_GAIN), with the openings as they stand (a spot's `shut` eased to its `gain` as its
 * opening, the front door unless it names another, opens to half) */
function exposeGain(eye: THREE.Vector3, state: StageState) {
  let g = 1;
  for (const e of EXPOSE_GAIN) {
    const d = Math.hypot(eye.x - e.x, eye.z - e.z);
    const k = 1 - smooth01((d - e.r) / e.r);
    const op = e.opening ?? 'door';
    const eg = e.shut === undefined ? e.gain : e.shut + (e.gain - e.shut) * Math.min(1, openness(state, op) / (OPENINGS[op].half ?? 0.5));
    if (k > 0) g = eg > 1 ? Math.max(g, 1 + (eg - 1) * k) : Math.min(g, 1 + (eg - 1) * k);
  }
  return g;
}
/** hips higher than this are standing (m): a seated face isn't given a standing spot's direct factor */
const SEAT_HIPS = 0.62;
/** the set's spots as EXPOSE models them (the stub set has none: these are the set's own values) */
interface SpotSpec {
  pos: THREE.Vector3;
  /** unit vector along the spot's aim */
  axis: THREE.Vector3;
  cone: number;
  penumbra: number;
}
const PENDANT_FALLBACK = { aim: [0.08, TABLE.top, 0.02] as [number, number, number], cone: 1.02, penumbra: 0.78 };
const ENTRY_FALLBACK = { aim: [ENTRY_LIGHT[0] + 0.2, 0, ENTRY_LIGHT[2] - 0.05] as [number, number, number], cone: 1.15, penumbra: 0.95, rel: 3.2 / 13 };
/**
 * one spot's light at a face: falloff by distance, its cone round its aim, and how squarely the face meets it (`iso`:
 * as if some part of the head faces it squarely, for the flag: the toy's round head shows a lamp-lit cheek to the
 * camera whichever way the face turns)
 */
function spotLevelAt(sp: SpotSpec, eye: THREE.Vector3, faceFwd: THREE.Vector3, iso = false) {
  const d = eye.distanceTo(sp.pos);
  const toB = sp.pos.clone().sub(eye).normalize();
  const fall = 1 / (1 + (d / EXPOSE.ref) ** 2);
  const coneCos = Math.cos(sp.cone), penCos = Math.cos(sp.cone * (1 - sp.penumbra));
  const spot = smooth01((-toB.dot(sp.axis) - coneCos) / (penCos - coneCos));
  const n = faceFwd.clone().setY(0).normalize().add(V(0, EXPOSE.faceTilt, 0)).normalize();
  const facing = iso ? 1 : EXPOSE.wrap + (1 - EXPOSE.wrap) * Math.max(0, n.dot(toB));
  return fall * spot * facing;
}
/** the least of the warm fill any face gets, wherever it stands */
const FILL_FLOOR = 0.4;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP_V = new THREE.Vector3(0, 1, 0);
/** portrait close-ups and singles, sized by height (m): air over the hair, and how far below the eyes the frame ends */
const PORTRAIT_CLOSE = { headroom: 0.07, below: 0.62 };
const PORTRAIT_SINGLE = { headroom: 0.1, below: 0.95 };
/** a portrait close aims this far from the head toward a held page or phone */
const PORTRAIT_PROP_PULL = 0.55;
/** a held page or phone comes into a portrait close's framing over ±this (s); the aim's hand, the higher (the left
 *  when they're level, as before), is blended between the two over the last PAGE_HAND (m) of the left's drop below the right */
const PAGE_EASE = 0.4;
const PAGE_HAND = 0.04;
/** that hand's weight averaged over a Gaussian of this sigma (s) on STEADY's grid: hands passing in height in a tenth
 *  of a second swung the aim between them 6.5 cm in one frame (19's portrait close at 7.77 s) */
const PAGE_HAND_SIGMA = 0.3;
/** the head-kept-whole limit on a portrait aim is reached softly over this share of it (a hard stop halted a moving
 *  aim dead in one sub-frame: 19 at 7.77 s) */
const PORTRAIT_HEAD_KNEE = 0.35;
/** a head's half-width with ears and hair (m at S 1.45), for keeping it whole in a portrait frame */
const PORTRAIT_HEAD_R = 0.22;
/** establishing shots and wides pan to keep everyone's head inside this share of the half-width */
const FOLLOW_MARGIN = 0.78;
/** a wide that can't hold everyone and would lose them all between them follows one (a prop worked within `op` s ranks
 *  first), held within `margin` of the half-frame */
const FOLLOW_WHO = { op: 1.2, margin: 0.4 };
/**
 * a follow keeps the one it's about (more than `lead[0]` of the claim; fully from `lead[1]`) whole: head and shoulders
 * (`body` m either side of the head's centre) inside `edge` of the half-width, and a walker's head no further than
 * `look` of the half-width toward where it's going (look room on that side, in full from `speed[1]` m/s across the
 * frame). (A pan held between the pans that put each of two at the edge kept 13's June at the frame's edge while her
 * claim was nearly all of it.)
 */
const FOLLOW_KEEP = { lead: [0.5, 0.75] as const, edge: 0.9, body: 0.26, look: 0.12, speed: [0.12, 0.5] as const };
/**
 * a follow's head fades out as it comes beside the lens (`z`: from 0.9 m in front to 0.3) or swings past `angle` off the
 * master's aim (rad, or `frames` half-frames if less), and any wide's as it walks off stage (over the walk's last `exit[0]`.. of it, on over its first
 * ..`exit[1]` coming on); its share of the frame goes with it and its hold loosens by `loose` rad; `base`: the weight
 * of the master's own aim, which keeps the pan where it was when nobody is left in front
 */
const FOLLOW_FADE = { z: [0.3, 0.9] as const, angle: [1.0, 1.3] as const, frames: [2.5, 3.5] as const, exit: [0.7, 0.3] as const, loose: 2, base: 1e-3 };
/** a follow's balance (see followAim's need): each head held in the frame at `frame` × (its share² + `floor`), the
 *  lead's head and shoulders whole at `keep` */
const FOLLOW_SOFT = { frame: 100, floor: 0.1, keep: 400 };
/** a head's radius (m) for whether a wide's middle pan holds it whole */
const FOLLOW_HEAD_R = 0.13;
/**
 * a wide that holds everyone (no follow) keeps each whole head, hair and ears (PORTRAIT_HEAD_R), inside `edge` of the
 * half-width, not only its centre inside FOLLOW_MARGIN: 16's portrait opening held Felix's centre at 0.78 and cut the
 * back of his head off at the frame's edge for the whole shot. Not in the released films (look-approved.ts), which keep
 * their pans
 */
const WIDE_WHOLE = { edge: 0.92, widen: 1.2, widenPort: WIDEN_OLD ? 1.2 : 1.3 };
/*
 * (`widenPort`, the 9:16 frame's limit, in every film: a portrait wide whose heads can't all stay whole followed the one
 * moving and let the other slide past the edge after a sit, 16's establish at 8.0 and 9.7 (Felix 20-30% out), 14's wide
 * at 16.75, 09's establish at 2.36; held a little wider, still, they stay whole. The released films without the `whole`
 * rule take it too in 9:16 (their landscape wides are as released). `&toywidenold` plays the old limits)
 */
/**
 * a follow's last `lead` s: the next shot's subject claims the frame as a walker does (×`w` in the claim), so the pan
 * comes to rest on who the cut goes to instead of being caught mid-way. 13's portrait opening, with June's walk to the
 * switch 2.4 s (f40060db), cut away mid-pan from her to Felix: her half off the left edge, him not yet in. Not in the
 * released films (look-approved.ts)
 */
const FOLLOW_NEXT = { lead: 1.0, w: 2 };
/**
 * a wide whose heads (whole, PORTRAIT_HEAD_R) span more of the master than `edge` of its width at some moment of the
 * shot (judged every 0.25 s from the master, before its push): the lens's tan widened by that, the same all shot, if
 * WIDE_WHOLE.widen is enough to hold them all (16's portrait two-shot across the table at 51.6 s had the backs of both
 * heads off the frame's edges); 1 otherwise, and in the released films
 */
function wideFit(scene: SceneInfo, shot: { t0: number; t1: number }, master: CamPose, aspect: number, ids: string[]) {
  if (APPROVED_WIDES[scene.id] && !APPROVED_RULES[scene.id]?.whole && (aspect >= 1 || WIDEN_OLD)) return 1;
  const inv = camOf(master, aspect).matrixWorldInverse;
  const tanH = Math.tan((master.fov * Math.PI) / 360) * aspect;
  let need = 1;
  for (let tt = shot.t0; tt < shot.t1; tt += 0.25) {
    let lo = Infinity, hi = -Infinity, n = 0;
    for (const id of ids) {
      const h = approxHeadPure(scene, id, tt);
      if (!h) continue;
      const v = h.applyMatrix4(inv);
      if (v.z > -0.3) continue;
      const phi = Math.atan2(v.x, -v.z), a = Math.atan(PORTRAIT_HEAD_R / Math.max(0.5, Math.hypot(v.x, v.z)));
      lo = Math.min(lo, phi - a);
      hi = Math.max(hi, phi + a);
      n++;
    }
    if (n > 1) need = Math.max(need, Math.tan((hi - lo) / 2) / (WIDE_WHOLE.edge * tanH));
  }
  return need <= (aspect < 1 ? WIDE_WHOLE.widenPort : WIDE_WHOLE.widen) ? need : 1;
}
/** the most a single or close-up swings round its subject to clear the other's props from the frame (rad) */
const MAX_SWING = 1.0;
/** a single or close-up sees at least three-quarters of the face: the lens within this angle of where it points (rad) */
const FACE_MAX = 0.85;
/** big props that stand between people on the table and must never cover a face in a single, close or OTS */
const COVER_PROPS = ['box'];
/** an insert searches this many 0.2 rad steps either way round its prop from the master's direction */
const INSERT_K = 13;
/** an insert (a macro close on a prop): frame height (m), lens, the look-down tilt (rad), push, aperture, and where in the glass it focuses */
const INSERT = { heightLand: 0.13, heightPort: 0.2, fovLand: 26, fovPort: 32, tilt: 0.24, push: 0.2, aperture: 0.0022, glassFocus: 0.74, openSide: 0.64 };
/**
 * INSERT_BEHIND: a hand or forearm just behind the prop (up to `reach` m past it) and inside its outline from the lens
 * (its half-width and its box's height at its distance, plus `pad` m) is seen through a glass and reads as in it: 01's
 * insert, Felix's far hand resting on the letter 5-15 cm behind the glass, looked dipped in the water on the ice cube
 * (98.5). The camera goes round the prop from the search's pick to the nearest angle that sees past it, if one costs no
 * more than `slack` over the pick (a hand in front, blocking, costs 5 or more): the insert keeps its composition
 */
const INSERT_BEHIND = { reach: 0.35, pad: 0.01, slack: 4 };
/**
 * CHEAT_REAL: the eye-line cheat aims at the shot's real camera (its plan's swing, side, OTS pose and hold, on the
 * Blocking's approximate heads: look.ts cheatCam), in every film. Before it, a pinned film without APPROVED_RULES'
 * `cheat` cheated to frameShot's unplanned framing, and one with it (and a searched plan) to the plan's side or held OTS
 * camera without its swing: the phantom lens stood 19-111° off the real one seen from the faces (07's close of Felix
 * 2-10.5, 01's OTS on Felix 49.5-55.5, 10's OTSes 4.5-24.5; 18's OTSes 52-58°, 17's singles 36-55°), and the singles'
 * 0.12 cheat (0.35 in two-shots) turned the eyes toward it, away from the partner. `&toycheatreal=0` plays the old cheat
 */
const CHEAT_REAL = typeof location === 'undefined' || new URLSearchParams(location.search).get('toycheatreal') !== '0';
/** look-dev: `&toyinsertang=<rad>` plays every insert at that angle round its prop from the master's direction */
const INSERT_ANG_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyinsertang') : null;
/**
 * inserts on things fixed in the set (no prop to hold: Ada's PRIME NUMBERS sheet on the fridge door): the centre, the
 * face's outward normal, its size (m). Framed square-on with `margin` round it (whole and readable), from a touch
 * toward the master's side (`swing` rad) and a touch above (`tilt` rad), pushing in slowly
 */
const FIXED_INSERTS: Record<string, { pos: [number, number, number]; normal: [number, number, number]; w: number; h: number }> = {
  homework: { pos: [KITCHEN.homework[0], KITCHEN.homework[1], KITCHEN.homework[2]], normal: [0, 0, 1], w: 0.21, h: 0.275 },
};
const FIXED_INSERT = { margin: 1.45, swing: 0.18, tilt: 0.08, fovLand: 28, fovPort: 34 };
/** an over-the-shoulder whose pair's line turns more than `turn` (rad) across its plan's samples holds its camera still */
const OTS_HOLD = { turn: 0.6 };
/**
 * a shot resumed after a cut-away this short or shorter (s): the same kind on the same subject two shots back, someone
 * else's shot between (a reaction cut, director.ts REACT). Unless it's pinned itself, it plays its first part's plan and
 * master, held at the framing that part ended on: the editing convention cuts back to the same framing (A/B/A), the
 * director, 2026-10-17
 */
const RESUME_CUT = 3.0;
/** an over-the-shoulder's foreground head: its radius at most this share of the half-width (a soft sliver) */
const OTS_SLIVER = 0.16;
/**
 * an over-the-shoulder whose best plan scores worse than this (per bestOts; portrait scores run higher) plays as a single
 * instead (good landscape plans score about 2; at 5–6 the search has run to its widest swing, the foreground actor out
 * of the frame and the subject seen side-on: 04's June at 7.1 and 11.8 s)
 */
const OTS_MAX_ERR = { land: 5, port: 24 };
/** in a single or close-up the other actor's head may show at most as a sliver this wide (share of the frame) */
const SINGLE_SLIVER = 0.1;
/** the fastest a long single may pan round its subject to follow the face (rad/s) */
const PAN_RATE = 0.12;
/**
 * a single, close, over-the-shoulder or two-shot frames each head as a camera operator follows it: the posed head
 * averaged over the moments round t (a Gaussian of `sigma` s out to `span` sigmas, tapered to 0 there, the cast posed
 * at every frame time `dt` and cached per shot). A head that pops between two frames (a pose handing over) no longer
 * jumps the camera, and with it the whole frame (13's single on Felix stepped 3.7° at 61.33 s as his reach for the
 * glass let go)
 */
const STEADY = { sigma: 0.08, span: 3, dt: 1 / 30 };
/**
 * STEADY_BIG: on a big move of a single's, close's or OTS's subject (the head's Gaussian-weighted spread round its mean over
 * this sigma's window past `r0`, fully past `r1`, m) the camera follows this slower average instead: the head travels in the
 * frame and the camera catches up after it, where STEADY slid the room with the head (01's single at 92.20 s: Felix's lean
 * to the glass, 29 cm in 0.4 s, read as a push-in on the same frames). Under r0, as before
 */
const STEADY_BIG = { sigma: 0.22, r0: 0.05, r1: 0.09 };
/**
 * STEADY_TALK: a close's or single's camera holds through the head's accents while it talks, as Pixar's closes hold and
 * let the head move: it follows each point at a slow average (`sigma` s) and takes STEADY's quicker follow only for the
 * part of the move past a soft dead zone (`d0` → `d1` m from the slow average). A nod or a phrase's new head angle (1-3 cm
 * at the skull's centre, more at the eyes) plays in a held frame and the frame settles after it over about half a second;
 * a lean, a sit or a stand still takes STEADY (and STEADY_BIG) as before. Under STEADY alone the frame followed about half
 * of a 0.1 s nod and re-centred a held phrase angle within 0.2 s (critic r10 and r11: "the head drifts a few pixels"
 * while it speaks). Up and down the follow is STEADY's past 1 cm (`d0y` → `d1y`): a close's eyes sit near the eye-line
 * band's lower edge, and held vertically the head's and torso's accents carried Felix's to 57% in 01's close at 16.75
 * (55% is the edge; 1.5 cm still left 55-56%), so the frame holds across and in depth and the nods read as the head's
 * own turn. `&toysteadytalk=sigma,d0,d1,d0y,d1y`, `&toysteadytalk=0` off
 */
const STEADY_TALK_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toysteadytalk')?.split(',').map(Number) : undefined;
const STEADY_TALK = { sigma: STEADY_TALK_Q?.[0] ?? 0.4, d0: STEADY_TALK_Q?.[1] ?? 0.03, d1: STEADY_TALK_Q?.[2] ?? 0.07, d0y: STEADY_TALK_Q?.[3] ?? 0, d1y: STEADY_TALK_Q?.[4] ?? 0.01 };
/**
 * CALM: the camera of a close, single, OTS or two-shot holds still while the people in it talk, nod and gesture, as a
 * Pixar dialogue shot does (locked, the performance playing inside the frame), and follows a real move (a walk, a sit, a
 * lean) as an eased pan over a second or more. The subject's head (and its eyes, crown and hands) is framed at its
 * Gaussian average over `follow` s round t, the window kept inside the shot; the other's head at its average over `hold`
 * s, so the camera doesn't orbit the subject as the other walks round (01's single of Felix swung 35 deg in 1.3 s as June
 * went to her chair). The followed heads are rest-locked (`rest`, calmRest): each sample of a head's path, smoothed over
 * `smooth` s, weighs in by a Gaussian of `lock` s in time and of `len` m in how far the head has travelled along its path
 * since, so inside a rest (talking, nodding, swaying) the frame holds on its average, and across a real move the samples
 * from before it drop out: the frame follows the move, eased, and settles on the new rest. It replaces STEADY (0.08 s),
 * STEADY_TALK and STEADY_BIG for these shots: under them the camera followed every head accent past a 3 cm dead zone, and
 * with the Pixar pass's bigger head and torso motion it moved 3-6x as much as the live release's inside a shot (the
 * user: "super jittery and fidgety and jumps around a ton"). Measured over whole films at 30 fps, landscape (live 83b9c6ff
 * | before | CALM): the aim's mean turn 01 0.96 | 3.5 | 0.55 deg/s, 19 0.36 | 2.28 | 0.45; still (under 0.3 deg/s) 01 60
 * | 24 | 56%, 19 70 | 21 | 53%; wobble round a 1 s average 01 0.08 | 0.28 | 0.02 deg. A dead zone with a quicker follow
 * past it stalled and surged on a walk (14 13.4-14.0). `&toycalm=0` off, `&toycalm=follow,hold`, `&toycalmrest=0` (a
 * plain `follow` s average) or `=smooth,lock,len` to try
 */
const CALM_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycalm') : null;
const CALM_QV = CALM_Q && CALM_Q.includes(',') ? CALM_Q.split(',').map(Number) : null;
const CALM_REST_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toycalmrest') : null;
const CALM_REST_QV = CALM_REST_Q && CALM_REST_Q.includes(',') ? CALM_REST_Q.split(',').map(Number) : null;
const CALM = {
  off: CALM_Q === '0',
  follow: CALM_QV?.[0] ?? 1.0,
  hold: CALM_QV?.[1] ?? 1.5,
  /** rest-locking (calmRest): `smooth` s, `lock` s, `len` m; `&toycalmrest=0` off (the plain `follow` average), `=smooth,lock,len` */
  rest: CALM_REST_Q === '0' ? null : { smooth: CALM_REST_QV?.[0] ?? 0.5, lock: CALM_REST_QV?.[1] ?? 2.5, len: CALM_REST_QV?.[2] ?? 0.15 },
};
/** `&toysteadybig=0`: STEADY alone on big moves (A/B for STEADY_BIG) */
const NO_STEADY_BIG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toysteadybig') === '0';
/**
 * EYE_BAND: a close's, single's or OTS's subject keeps its eyes off the lower edge of the eye-line band (qa.ts
 * FRAMING.eyes: 55% of the frame from the top in landscape, 50% in portrait). The frames aim at the head's centre, so a
 * bowed head or the torso's accents carried the eyes past it (01's close of Felix at 16.75: 57%). Past `knee` (share of
 * the frame from the top) the aim tilts down just enough that the steady eyes ease toward `max` and never cross it (a
 * tanh knee: under the knee nothing moves, a little past it next to nothing). `&toyeyeband=0` off,
 * `&toyeyeband=kneeLand,maxLand,kneePort,maxPort` to try
 */
const EYE_BAND_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyeband') : null;
const EYE_BAND_QV = EYE_BAND_Q && EYE_BAND_Q.includes(',') ? EYE_BAND_Q.split(',').map(Number) : null;
const EYE_BAND = {
  off: EYE_BAND_Q === '0',
  land: [EYE_BAND_QV?.[0] ?? 0.53, EYE_BAND_QV?.[1] ?? 0.5475] as [number, number],
  port: [EYE_BAND_QV?.[2] ?? 0.485, EYE_BAND_QV?.[3] ?? 0.4975] as [number, number],
};
/** how far it may dolly in past the other's props (share of the distance kept) */
const DOLLY_STEPS = [1, 0.9, 0.8, 0.7];
/**
 * with a tighter lens it may dolly in further: close to the subject the other, a metre off along the eye-line,
 * falls out past the frame's edge (a three-quarter single on someone facing their partner sees the partner beside
 * them from any further off)
 */
const DOLLY_STEPS_TIGHT = [1, 0.9, 0.8, 0.7, 0.6, 0.5];
/** what dollying in past 0.7 costs per unit beyond it (the near lens swells the arms and shoulders) */
const DOLLY_DEEP_COST = 1.0;
/** how far it may rise to look over them (m) */
const RISE_STEPS = [0, 0.1, 0.2, 0.3, 0.4];
/** how much of a landscape single's lead room toward the other it may give up (the edge nearest them moves away) */
const LEAD_STEPS = [1, 0.5, 0];
/**
 * how far it may tighten round the face to frame out what the other holds (the lens narrows, the face keeps its
 * place in the frame): a single down to a medium close, a close-up only a little; tried only when the swings,
 * rises, dollies and lead changes leave some of a prop in the frame
 */
const TIGHT_STEPS = { single: [1, 0.9, 0.8, 0.72], close: [1, 0.9] };
/** a tightened single keeps the prop this far out of the frame (of the half-frame: a margin for its motion) */
const TIGHT_CLEAR = { base: 1, edge: 1.15 };
/** the moments in a shot (share of it) where a tightened single is checked clear, beside the plan's own samples */
const TIGHT_CHECKS = [0.02, 0.26, 0.54, 0.81, 0.99];
/** what tightening costs per unit (a closer single than the cut asked for) */
const TIGHT_COST = 0.5;
/** without the subject's crown to hand, the point it tightens round: this far above the head's centre (heads) */
const TIGHT_UP = 0.45;
/** the most points a held prop is sampled by (its parts' boxes, evenly thinned) */
const SHAPE_MAX = 162;
/**
 * a camera never stands inside the room's solids (set-layout SOLIDS: the furniture, the kitchen run and its wall
 * units; it would see the inside of a cabinet or a wall), kept CAM_CLEAR from them, nor over the counter run at
 * any height (a lens pressed to the tiles among the jars is no shot in this look), nor outside the walls
 */
const CAM_CLEAR = 0.1;
/** the cheat camera of a shot out on the landing is held this far (m) inside the landing's box (look.ts cheatCam) */
const CHEAT_PORCH = 0.05;
/**
 * a camera out on the landing, looking in through the open front door at `at`: inside the landing (clear of its walls by
 * CAM_CLEAR) and its line to `at` through the doorway (the wall's plane crossed inside the opening, under its head)
 */
function onLanding(p: THREE.Vector3, at: THREE.Vector3) {
  const m = CAM_CLEAR;
  if (p.x < PORCH.x0 + m || p.x > PORCH.x1 - m || p.z < PORCH.z0 + m || p.z > PORCH.z1 - m || p.y < 0.25 || p.y > PORCH.ceiling - 0.12) return false;
  if (at.x >= DOOR.wallX) return false;
  // (the whole head, not just its middle: the jamb hid half of Felix's face from a landing camera in 10)
  const side = V(-(at.z - p.z), 0, at.x - p.x).normalize();
  // (through both faces of the thick wall, and clear of the casing round the opening on the landing side)
  for (const [l, u] of LANDING_HEAD) {
    const q = at.clone().addScaledVector(side, l).add(V(0, u, 0));
    for (const [wx, m] of [[DOOR.wallX, 0.03], [DOOR.wallX + ROOM.wallThick, 0.07]] as const) {
      const k = (p.x - wx) / (p.x - q.x);
      const z = p.z + (q.z - p.z) * k, y = p.y + (q.y - p.y) * k;
      if (!(z > DOOR.z0 + m && z < DOOR.z1 - m && y < DOOR.height - m)) return false;
    }
  }
  return true;
}
/** points round a head (across the line of sight, up) that a landing camera must see through the doorway */
const LANDING_HEAD: [number, number][] = [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.12]];
/**
 * clear for a camera: in the room (camClear), or on the landing seeing `at` through the door while it's open; and never
 * within LEAF_CLEAR of the open door's leaf (10's singles on Okafor stood at its free edge, the door 76% of the frame)
 */
const camClearAt = (p: THREE.Vector3, at: THREE.Vector3, leaf: THREE.Matrix4 | null | undefined) =>
  (camClear(p, at) || (!!leaf && onLanding(p, at))) && (!leaf || LEAF_BOX.distanceToPoint(p.clone().applyMatrix4(leaf)) > LEAF_CLEAR);
const LEAF_CLEAR = 0.45;
/**
 * a NEAR_SOFT piece counts only within this angle (rad) of where the camera looks (given `aim`): behind or beside the
 * lens it fills nothing (05's released single on June stood by the coats looking away from them, and the margin round
 * them later ruled it out, and the shot with it)
 */
const NEAR_SOFT_AHEAD = 1.05;
/** a NEAR_SOFT piece's box is in front of a camera at p looking at aim */
function softAhead(p: THREE.Vector3, aim: THREE.Vector3 | undefined, so: (typeof SOLIDS)[number]) {
  if (!aim) return true;
  const q = V(Math.min(Math.max(p.x, so.rect[0]), so.rect[2]), Math.min(Math.max(p.y, so.y0), so.y1), Math.min(Math.max(p.z, so.rect[1]), so.rect[3]));
  const toBox = q.sub(p), toAim = aim.clone().sub(p);
  if (toBox.lengthSq() < 1e-8 || toAim.lengthSq() < 1e-8) return true;
  return toBox.angleTo(toAim) < NEAR_SOFT_AHEAD;
}
function camClear(p: THREE.Vector3, aim?: THREE.Vector3) {
  const m = CAM_CLEAR;
  if (p.x < ROOM.left + m || p.x > ROOM.right - m || p.z < ROOM.back + m || p.y < 0.25 || p.y > ROOM.ceiling - 0.12) return false;
  if (p.x > KITCHEN.x0 - m && p.z < KITCHEN.zFront + m) return false;
  // nor beside the lamp's shade (08's single at the counter stood against it: the shade filled 80% of the frame)
  if (Math.hypot(p.x - PENDANT.x, p.y - (PENDANT.rimY + PENDANT.shadeH * 0.5), p.z - PENDANT.z) < PENDANT.shadeR + SHADE_CLEAR) return false;
  // nor in among the things that fill a lens from close: the coats on their hooks (10's and 14's door coverage), the
  // shelves, the corner plant
  for (const so of SOLIDS) {
    const pad = NEAR_SOFT[so.name];
    if (pad && p.x > so.rect[0] - pad && p.x < so.rect[2] + pad && p.z > so.rect[1] - pad && p.z < so.rect[3] + pad && p.y > so.y0 - pad && p.y < so.y1 + pad && softAhead(p, aim, so)) return false;
  }
  return insideSolid(p.x, p.y, p.z, m) === null;
}
/**
 * set pieces that crowd a frame from close (the coats on their hooks by the front door): the share of a gx×gy grid of
 * rays through the frame that meet one's box within `near` (m), and (given the subject) only in front of them or within
 * `lens` of the lens
 */
const FG_CLUTTER = { names: ['coats'], near: 2.0, lens: 1.1, gx: 8, gy: 5 };
const FG_BOXES: THREE.Box3[] = SOLIDS.filter((so) => FG_CLUTTER.names.includes(so.name)).map((so) => new THREE.Box3(V(so.rect[0], so.y0, so.rect[1]), V(so.rect[2], so.y1, so.rect[3])));
const fgRay = new THREE.Ray();
const fgHit = V();
function fgClutter(c: CamPose, aspect: number, subject?: THREE.Vector3, within?: number) {
  // (behind the subject they're the room; in front of them, or at the lens, they crowd it)
  const near = within ?? (subject ? Math.min(FG_CLUTTER.near, Math.max(FG_CLUTTER.lens, subject.distanceTo(c.pos) - 0.25)) : FG_CLUTTER.near);
  if (!FG_BOXES.some((b) => b.distanceToPoint(c.pos) < near)) return 0;
  const q = camOf(c, aspect).quaternion;
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  let n = 0;
  for (let j = 0; j < FG_CLUTTER.gy; j++)
    for (let i = 0; i < FG_CLUTTER.gx; i++) {
      const u = ((i + 0.5) / FG_CLUTTER.gx) * 2 - 1, v = ((j + 0.5) / FG_CLUTTER.gy) * 2 - 1;
      fgRay.origin.copy(c.pos);
      fgRay.direction.set(u * tanH, v * tanV, -1).normalize().applyQuaternion(q);
      for (const b of FG_BOXES)
        if (fgRay.intersectBox(b, fgHit) && fgHit.distanceTo(c.pos) < near) {
          n++;
          break;
        }
    }
  return n / (FG_CLUTTER.gx * FG_CLUTTER.gy);
}
/**
 * a single, close or over-the-shoulder whose planned frames the coats crowd (FG_CLUTTER, mean share over the plan's
 * samples above `retry`) is planned again from the other side of its line (the master mirrored across it), and taken
 * if that crowds them under `better` × as much: Okafor through the half-open front door, the coats on the room's
 * front side of the doorway
 */
const FG_SIDE = { retry: 0.06, better: 0.4, turn: 0.2, full: 0.5, fullSlack: 0.1 };
/** a camera mirrored across the vertical plane through a and b (its place and its aim) */
function mirrorAcross(c: CamPose, a: THREE.Vector3, b: THREE.Vector3): CamPose {
  const d = V(b.x - a.x, 0, b.z - a.z).normalize();
  const m = (p: THREE.Vector3) => {
    const v = V(p.x - a.x, 0, p.z - a.z);
    const r = d.clone().multiplyScalar(2 * v.dot(d)).sub(v);
    return V(a.x + r.x, p.y, a.z + r.z);
  };
  return { pos: m(c.pos), target: m(c.target), fov: c.fov, focus: c.focus };
}
/** set pieces a camera keeps further from than CAM_CLEAR (m): close to them the frame fills with them */
const NEAR_SOFT: Record<string, number> = { coats: 0.45, 'left-shelf': 0.4, shelf: 0.35, shelf2: 0.35, plant: 0.35, bookcase: 0.35 };
/** a camera keeps this far from the lamp's shade (beyond its radius, m) */
const SHADE_CLEAR = 0.45;

/** a held prop someone else holds, as a world sphere */
interface Blocker {
  pts: THREE.Vector3[];
  by: string;
}
/** what a shot searched for once: the over-the-shoulder's angle, or a single's swing round its subject */
interface ShotPlan {
  ots?: { D: number; th: number; hk: number; fov?: number; third?: number };
  /** an over-the-shoulder that found no clear place to stand plays as a single on its subject */
  asSingle?: boolean;
  /** a single's swing round its subject, dolly, rise, and how much of its lead room toward the other it keeps */
  adj?: Adjust;
  /** an insert's angle round its prop, from the master's direction (rad) */
  insertAng?: number;
  /** a portrait two-shot that couldn't hold both faces, planned as an over-the-shoulder on its subject */
  twoAs?: boolean;
  /** a single or close that couldn't clear the other actor, played as an over-the-shoulder over them (OTHER_OTS) */
  asOts?: boolean;
  /** the wide the shot is framed from when it's covered from the other side of its line (FG_SIDE) */
  base?: CamPose;
  /**
   * the side of the eye-line the shot is framed from, held for the whole shot (SIDE_LOCK): a point far out on that
   * side, standing in for the master wherever only its side of the line counts
   */
  sideAt?: THREE.Vector3;
  /** a released film's plan, read from look-approved.ts (its framing is kept as released) */
  approved?: boolean;
  /** an OTS whose pair turns round each other as one walks: the camera stands where the shot's middle puts it (OTS_HOLD) */
  otsHold?: THREE.Vector3;
  /** look-dev: its adj set by `&toyadjset` */
  adjSet?: boolean;
  /** how far back the played camera stands on a longer lens (R3_PULL: 1 = where the plan put it), once per shot */
  pull?: number;
  /** how far the played camera is raised toward an upturned face (R3_PULL.rise, m), once per shot */
  rise?: number;
  /** how much wider the played lens is so a reader's hands and page are in the frame (R3_PULL.read: 1 = none) */
  wide?: number;
  /** the played camera swung round its subject, away from the other, where straight back was blocked (R3_PULL.swings, rad) */
  swing?: number;
  /** an over-the-shoulder that keeps the plan's own lens: the round's longer one cut the foreground head in half (R3_FRAME.otsCut), once per shot */
  otsOwn?: boolean;
}
interface PlanSample {
  t: number;
  shot: StageFrame['shot'];
  a: THREE.Vector3;
  b?: THREE.Vector3;
  /** the subject's face direction (horizontal) */
  face: THREE.Vector3;
  /** the top of the subject's head, hair included (a tighter lens keeps it where it was in the frame) */
  crown: THREE.Vector3;
  cam: CamPose;
  blockers: Blocker[];
  /** the other actor's body as capsules (bodyOf: the QA's solids), for OTHER_OTS */
  body?: Capsule[];
  /** the other actor's own head (a single's b may stand in for whom the subject looks at) */
  ob?: THREE.Vector3;
  /** points of big props standing between people (the box and its plant): never over a face */
  cover: THREE.Vector3[];
  /** what the subject holds (each prop's box, world → its own space) and points on their face (HELD_COVER) */
  held?: { inv: THREE.Matrix4; box: THREE.Box3 }[];
  facePts?: THREE.Vector3[];
  /** the subject's cranium centre and its half-width with the hair (world), for the head's outline (TANGENT) */
  skull?: { c: THREE.Vector3; rx: number };
  /** the front door's leaf, standing open at this moment (world → leaf space), or null when it's shut */
  leaf?: THREE.Matrix4 | null;
}

/** what look.ts needs from the set (toy-set's KitchenSet, or the stub below) */
interface SetLike {
  root: THREE.Object3D;
  env: THREE.Texture;
  envLevel?: number;
  bulb: THREE.Vector3;
  hold(name: string, gripWorld: THREE.Matrix4 | null): void;
  chairSlide?(seat: string, m: number): void;
  /** the shot on screen is on a face (close, single, OTS): the lamp's shadows soften (set.ts PENDANT_SHADOW) */
  faceShot?(on: boolean): void;
  update(f: StageFrame, sub: SubFrame): void;
  prop(name: string): { obj: THREE.Object3D; grip: THREE.Matrix4; grip2?: THREE.Matrix4 } | null;
  /** is a prop on set in frame f, from the frame alone (set.ts; `visible` is the last frame's) */
  presentAt?(name: string, f: StageFrame): boolean;
  cameras(portrait: boolean): Record<string, CamPose>;
  screenGlow?(): { laptop: number; phone: number; laptopPos?: THREE.Vector3; phonePos?: THREE.Vector3 };
  /** the lamp's level this sub-frame (0 off … 1 on, eased through a switch) */
  lampNow?: number;
  darkLights?(): { dark: number; moonDir: THREE.Vector3; moonCol: THREE.Color; cityPos: THREE.Vector3; cityCol: THREE.Color };
  /** the set's lights (EXPOSE reads the pendant's and the entry's place, aim and cone) */
  lights?: { pendant?: THREE.SpotLight; entry?: THREE.SpotLight; work?: THREE.SpotLight };
  grade?(g: Cinema['grade'], f: StageFrame): void;
}

class ToyLook implements Look {
  /** the shutter's sub-frames for the output frame about to render (STROBE: set by prepare, read after it) */
  private nSamples = STROBE.min;
  get samples() {
    return this.nSamples;
  }
  private phoneSpot: THREE.SpotLight | null = null;
  private rimLight: THREE.RectAreaLight | null = null;
  /** the last frame's camera and holds (for STROBE's probes) */
  private lastCam: CamPose | null = null;
  private lastHolds: PropHold[] = [];
  /** the set's full light levels (set.ts LIGHT): the entry light's strength beside the pendant's, for EXPOSE */
  private lightLevels: { pendant: number; entry: number; work: number } | null = null;
  private set!: SetLike;
  private chars = new Map<string, ToyCharacter>();
  private perf!: Performer;
  private scene!: SceneInfo;

  async setup(cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    this.scene = scene;
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const mod = (await import('./set.ts')) as unknown as { KitchenSet?: { create(cin: Cinema): Promise<SetLike> }; LIGHT?: { pendant: number; entry: number; work: number }; WRAPPED_MASTER?: { cam: unknown } };
    this.set = mod.KitchenSet ? await mod.KitchenSet.create(cin) : stubSet(cin);
    this.wrapped = mod.WRAPPED_MASTER ?? null;
    if (mod.LIGHT) this.lightLevels = { pendant: mod.LIGHT.pendant, entry: mod.LIGHT.entry, work: mod.LIGHT.work };
    group.add(this.set.root);
    const ids = scene.cast.filter((id) => CAST[id]);
    const list = await Promise.all(ids.map((id) => ToyCharacter.create(CAST[id], this.set.env)));
    ids.forEach((id, i) => {
      this.chars.set(id, list[i]);
      group.add(list[i].root);
    });
    this.perf = new Performer(scene, this.chars);
    // (the phone's light on the face that reads it: PHONE_GLOW; off until a phone is up)
    this.phoneSpot = new THREE.SpotLight(PHONE_GLOW.spot.col, 0, PHONE_GLOW.spot.reach, PHONE_GLOW.spot.angle, PHONE_GLOW.spot.penumbra, 2);
    this.phoneSpot.castShadow = false;
    group.add(this.phoneSpot, this.phoneSpot.target);
    // (the close-up rim: CLOSE_LIGHT; off outside the shots on a face)
    this.rimLight = new THREE.RectAreaLight(CLOSE_LIGHT.rim.col, 0, CLOSE_LIGHT.rim.w, CLOSE_LIGHT.rim.h);
    group.add(this.rimLight);
    fixGrips(this.set);
  }

  /**
   * once per output frame, before its sub-frames: how many the shutter needs (STROBE). The scene is posed and framed at
   * STROBE.probes moments across the shutter; every feature that reads as an edge (each figure's eyes, brows, nose,
   * mouth, chin, ears, the head's outline, its wrists and fingers, the props in hand, and the room itself as the camera
   * moves) is projected at each, and the fastest any of them travels sets n so neighbouring sub-frames land at most
   * STROBE.px apart at the release's resolution (STROBE.ref on the long side), from STROBE.min to STROBE.max. Four
   * sub-frames strobed a fast head turn into three copies of the face ~20 px apart (01's portrait at 19.4 s)
   */
  prepare(cin: Cinema, f: StageFrame) {
    this.nSamples = STROBE_FIXED ?? this.strobe(cin, f);
  }
  private strobe(cin: Cinema, f: StageFrame) {
    const half = (0.5 * (cin.shutter || 0.5)) / (cin.fps || 30);
    const aspect = cin.aspect;
    const probes: { cam: CamPose; pts: THREE.Vector3[] }[] = [];
    for (let i = 0; i < STROBE.probes; i++) {
      const dt = -half + (2 * half * i) / (STROBE.probes - 1);
      const t = f.t + dt;
      this.frame(cin, { ...frameAtT(f, t), frameT: f.frameT, shot: f.shot, sinceSwitch: f.sinceSwitch }, { t, frameT: f.frameT, k: -1, n: 0 });
      if (!this.lastCam) return STROBE.min;
      probes.push({ cam: { ...this.lastCam, pos: this.lastCam.pos.clone(), target: this.lastCam.target.clone() }, pts: this.strobePoints() });
    }
    // (the room: a 5×5 grid across the frame at the focus and at the set behind each point, the room's far side or the
    // first piece of furniture before it, carried with the world as the camera moves: the strobe check's own measure.
    // At the focus and 3× it, the table in front of the wall was missed: 03's pan at 24.6 s, 3.7 px a step at 4)
    const mid = probes[Math.floor(probes.length / 2)];
    const c1 = camOf(mid.cam, aspect);
    const room: THREE.Vector3[] = [];
    for (const x of [-1, -0.5, 0, 0.5, 1])
      for (const y of [-1, -0.5, 0, 0.5, 1]) {
        const d = V(x, y, 0.5).unproject(c1).sub(c1.position).normalize();
        const back = setDepth(c1.position, d);
        for (const t of Number.isFinite(back) ? [mid.cam.focus, back] : [mid.cam.focus]) room.push(c1.position.clone().addScaledVector(d, t));
      }
    const cams = probes.map((p) => camOf(p.cam, aspect));
    const W = aspect >= 1 ? STROBE.ref : STROBE.ref * aspect, H = aspect >= 1 ? STROBE.ref / aspect : STROBE.ref;
    // (a feature off the frame's edge travels no further than just past it: only what's seen strobes)
    const cl = (x: number) => Math.max(-STROBE.edge, Math.min(STROBE.edge, x));
    const px = (v: THREE.Vector3) => (v.z < 1 && v.z > -1 && Number.isFinite(v.x) ? [((cl(v.x) + 1) / 2) * W, ((1 - cl(v.y)) / 2) * H] : null);
    const inFrame = (v: THREE.Vector3) => v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
    let worst = 0;
    const path = (ws: THREE.Vector3[]): number => {
      const vs = ws.map((w, i) => w.clone().project(cams[i]));
      if (!vs.some(inFrame)) return 0;
      const ps = vs.map(px);
      if (ps.some((p) => !p)) return 0;
      // (its travel over the whole shutter at the rate of its fastest stretch: a hand flicked at the shutter's open
      // and still by its close strobes as a fast hand does)
      let L = 0;
      for (let i = 1; i < ps.length; i++) L = Math.max(L, Math.hypot(ps[i]![0] - ps[i - 1]![0], ps[i]![1] - ps[i - 1]![1]) * (ps.length - 1));
      worst = Math.max(worst, L);
      return L;
    };
    let pan = 0;
    for (const w of room) pan = Math.max(pan, path(probes.map(() => w)));
    const n = Math.min(...probes.map((p) => p.pts.length));
    for (let i = 0; i < n; i++) path(probes.map((p) => p.pts[i]));
    const k = Math.min(STROBE.max, Math.max(STROBE.min, Math.ceil(worst / STROBE.px)));
    if (STROBE_LOG) ((globalThis as { __toySamples?: Record<string, { n: number; px: number; pan: number }> }).__toySamples ??= {})[f.frameT.toFixed(4)] = { n: k, px: worst, pan };
    if (DEBUG_CAM) console.warn(`[toy-strobe] t ${f.frameT.toFixed(3)} travel ${worst.toFixed(1)} px (the room ${pan.toFixed(1)}) -> ${k} sub-frames`);
    return k;
  }
  /** the features STROBE follows, in a fixed order (each figure, then each held prop's shape), at the pose now */
  private strobePoints() {
    const out: THREE.Vector3[] = [];
    // (a figure off stage, or a prop not in hand, at any of the three moments isn't followed: NaN)
    const off = () => V(NaN, NaN, NaN);
    for (const [, c] of this.chars) {
      const show = c.root.visible;
      c.headGroup.updateWorldMatrix(true, false);
      const M = c.headGroup.matrixWorld;
      const A = c.anchors, F = FACE[c.id];
      const cr = F.cranium;
      const loc: [number, number, number][] = [
        [A.eyeL[0], A.eyeL[1], A.eyeL[2]], [-A.eyeL[0], A.eyeL[1], A.eyeL[2]],
        [A.browL[0], A.browL[1], A.browL[2]], [-A.browL[0], A.browL[1], A.browL[2]],
        [A.nose[0], A.nose[1], A.nose[2]], [A.mouth[0], A.mouth[1], A.mouth[2]], [0.025, A.mouth[1], A.mouth[2] - 0.005], [-0.025, A.mouth[1], A.mouth[2] - 0.005],
        [F.chin.c[0], F.chin.c[1] - F.chin.r[1], F.chin.c[2]], [F.ear.c[0], F.ear.c[1], F.ear.c[2]], [-F.ear.c[0], F.ear.c[1], F.ear.c[2]],
        [cr.c[0] + cr.r[0], cr.c[1], cr.c[2]], [cr.c[0] - cr.r[0], cr.c[1], cr.c[2]], [cr.c[0], cr.c[1] + cr.r[1], cr.c[2]], [cr.c[0], cr.c[1], cr.c[2] + cr.r[2]], [cr.c[0], cr.c[1], cr.c[2] - cr.r[2]],
      ];
      for (const l of loc) out.push(show ? V(l[0], l[1], l[2]).applyMatrix4(M) : off());
      // (the jaw: the lower lip's front and the chin as the jaw carries them, so a fast-closing jaw gets its sub-frames)
      for (const l of [[0, A.mouth[1] - 0.012, A.mouth[2]], [F.chin.c[0], F.chin.c[1] - F.chin.r[1], F.chin.c[2]]]) out.push(show ? V(l[0], l[1], l[2]).applyMatrix4(c.faceRig.jaw.matrix).applyMatrix4(M) : off());
      for (const sd of ['L', 'R'] as const) {
        out.push(show ? c.jointWorld(`fore${sd}`) : off());
        // (the hand's own joints, the fingers' and the thumb's, and each finger's tip a joint's length beyond its last)
        const h = c.hands[sd];
        h.frame.updateWorldMatrix(true, false);
        const HM = h.frame.matrixWorld;
        const js = h.bones.map((b) => b.position.clone().applyMatrix4(HM));
        for (let i = 0; i < STROBE.handPts; i++) out.push(show && js[i] ? js[i] : off());
        // (each digit's tip: the end of its last segment's capsule)
        const caps = handCapsules(h.bones, sd === 'L');
        const digit = (b: number) => HAND_BONES[b].replace(/\d+$/, '');
        for (let i = 0; i < caps.length; i++) if (caps[i].bone > 0 && (i + 1 >= caps.length || digit(caps[i + 1].bone) !== digit(caps[i].bone))) out.push(show ? caps[i].b.clone().applyMatrix4(HM) : off());
        // (and the palm's far end across its width, in the hand's own frame: on a flick it swings further than the joints)
        for (const x of [-PALM.w * 0.8, 0, PALM.w * 0.8]) out.push(show ? V(x, 0, PALM.len).applyMatrix4(HM) : off());
      }
    }
    // (props in hand, in the order of PROP_REST: each one's corners, the box round all of it, then its own parts, when
    // held: the parts alone left out a carried carton's far corners, 01's box at 27.2-28.3 s, 9 px a sub-frame at 5-10)
    const held = new Set(this.lastHolds.map((h) => h.prop));
    for (const name of Object.keys(PROP_REST)) {
      const p = this.set.prop(name);
      const on = !!p && held.has(name) && p.obj.visible;
      const bx = on ? this.localBox(name) : null;
      const corners: THREE.Vector3[] = [];
      if (bx) for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) corners.push(V(x, y, z));
      const pts = [...corners, ...(on ? this.localShape(name) : [])].slice(0, STROBE.propPts);
      p?.obj.updateWorldMatrix(true, false);
      for (let i = 0; i < STROBE.propPts; i++) out.push(on && pts[i] ? pts[i].clone().applyMatrix4(p!.obj.matrixWorld) : off());
    }
    return out;
  }

  frame(cin: Cinema, f0: StageFrame, sub: SubFrame) {
    // before the first frame (a shutter's early sub-frames) the look is frozen at t = 0: the opening
    // staging, holds, rest poses and cues all read t = 0, so frame 0 (the overture's cut) is clean
    const f = f0.t < 0 ? atZero(f0) : f0;
    // (the follow-through's input is the frame's own pose's alone: every other pose, a plan's or a sample's, has none)
    for (const c of this.chars.values()) c.follow = null;
    const P = cin.portrait;
    const cams = this.set.cameras(P);
    const wide = cams.wide;
    // 1. the camera on approximate heads (where the Blocking puts everyone), for the eye-line cheat
    const { ctx, cam0, heads0 } = this.cheatCtx(f, cams, P, cin.aspect);
    if (DEBUG_CAM && sub.k === 0) console.warn(`[toy-cheat] t ${f.t.toFixed(2)} ${f.shot.kind} cam ${ctx.cam.toArray().map((x) => x.toFixed(4))} cheat ${ctx.cheat}`);
    const single = f.shot.kind === 'single' || f.shot.kind === 'close' || f.shot.kind === 'ots';
    // 2. the shot's plan: anything searched (the over-the-shoulder angle, a swing that clears the other's
    // props from the edge) is chosen once per shot from poses sampled across it, so nothing pops mid-shot
    const plan = this.shotPlan(f, ctx, cams, P, cin.aspect);
    // (the shot as it plays, for the QA: window.__toyPlayed, its kind on the plan: a single turned over the other actor
    // plays as an over-the-shoulder, OTHER_OTS, their shoulder in the foreground on purpose)
    if (typeof window !== 'undefined') (window as unknown as { __toyPlayed?: { t0: number; kind: string } }).__toyPlayed = { t0: f.shot.t0, kind: playedKind(f.shot.kind, plan) };
    // (the heads as the camera follows them: STEADY)
    // (the camera's moment: inside the shot. A frame takes its shot from frameT, and its first and last sub-frames may
    // lie just outside it; the camera holds at the shot's ends for them rather than reading a moment of another shot)
    // (and the push's progress through the shot at that moment: read from frameT, it held still across each frame's
    // sub-frames and stepped between frames, 10's 0.8 push on June and Okafor at 73.4 s 0.29° a frame)
    const tc = Math.min(Math.max(f.t, f.shot.t0), f.shot.t1);
    const fc: StageFrame = { ...f, t: tc, shot: { ...f.shot, u: Math.max(0, Math.min(1, (tc - f.shot.t0) / Math.max(0.01, f.shot.t1 - f.shot.t0))) } };
    const steady = this.steadyHeads(fc, cams, P, cin.aspect);
    // 3. act (the follow-through first: the rig on its grid over the last FOLLOW.window s, follow.ts)
    const fol = this.followFor(f, cams, P, cin.aspect);
    for (const [id, c] of this.chars) c.follow = fol[id] ? { t: f.t, samples: fol[id] } : null;
    const holds = this.perf.pose(f, ctx);
    this.lastHolds = holds;
    // 4. the camera on the posed heads
    const posed = this.headsNow();
    const heads: Record<string, THREE.Vector3> = { ...posed };
    if (steady) for (const id of Object.keys(heads)) if (steady[id]) heads[id] = steady[id];
    this.camShift = steady && f.shot.subject && steady[f.shot.subject] && posed[f.shot.subject] ? steady[f.shot.subject].clone().sub(posed[f.shot.subject]) : null;
    this.insertC = steady?.['@prop'] ?? null;
    this.steadyHands = steady?.['@handL'] && steady['@handR'] ? { L: steady['@handL'], R: steady['@handR'], w: steady['@pageW']?.x } : null;
    this.steadyFace = steady?.['@eye'] && steady['@crown'] && f.shot.subject && steady[f.shot.subject] ? { eye: steady['@eye'], eyeF: steady['@eyeF'] ?? steady['@eye'], crown: steady['@crown'], head: steady[f.shot.subject] } : null;
    this.steadyEyes = steady ? this.eyeSamples : null;
    // (a shot planned from the other side of its line, FG_SIDE: its own wide, the master mirrored across the line)
    const base = plan.base ?? this.chooseWide(f, cams, P, cin.aspect);
    let cam: CamPose;
    if (FORCE_CAM && cams[FORCE_CAM]) cam = cams[FORCE_CAM];
    else if (FREE_CAM) cam = { pos: V(FREE_CAM[0], FREE_CAM[1], FREE_CAM[2]), target: V(FREE_CAM[3], FREE_CAM[4], FREE_CAM[5]), fov: FREE_CAM[6] ?? 30, focus: Math.hypot(FREE_CAM[0] - FREE_CAM[3], FREE_CAM[1] - FREE_CAM[4], FREE_CAM[2] - FREE_CAM[5]) };
    else {
      cam = this.shotCam(fc, Object.keys(heads).length ? heads : heads0, base, P, cin.aspect, plan, holds);
      this.camShift = null;
      this.insertC = null;
      this.steadyHands = null;
      this.steadyFace = null;
      // (a camera out on the landing looking in through the open front door stays there)
      // (planned there, through the doorway at the plan's samples: between them the swing may graze the casing's margin,
      // and pulled back into the room the camera landed in Felix's head)
      const onPorch = cam.pos.x > PORCH.x0 + 0.05 && cam.pos.x < PORCH.x1 && cam.pos.z > PORCH.z0 && cam.pos.z < PORCH.z1 && cam.pos.y < PORCH.ceiling - 0.05;
      if (!(openness(f.state, 'door') > 0.02 && onPorch)) {
        keepInRoom(cam);
        keepOutOfSolids(cam);
      }
    }
    if (DEBUG_CAM && sub.k === 0) {
      const bl = this.heldBlockers(holds, f);
      console.warn(`[toy-intrude] t ${f.t.toFixed(2)} ${bl.map((x) => x.by + ':' + x.pts.length).join(',')} intrusion ${intrusion(cam, bl, cin.aspect).toFixed(3)}`);
    }
    if (DEBUG_SUB) console.warn(`[toy-sub] t ${f.t.toFixed(4)} k ${sub.k} ${f.shot.kind} ${f.shot.t0.toFixed(2)} pos ${cam.pos.toArray().map((x) => x.toFixed(4))} target ${cam.target.toArray().map((x) => x.toFixed(4))} fov ${cam.fov.toFixed(2)} cam0 ${cam0.pos.toArray().map((x) => x.toFixed(3))} heads ${[...this.chars].map(([id, c]) => id + ':' + c.headWorld().toArray().map((x) => x.toFixed(3)).join(',')).join(' ')}`);
    if (DEBUG_CAM && sub.k === 0 && f.shot.other && f.shot.subject && posed[f.shot.subject]) {
      const bo = this.bodyOf(f.shot.other);
      if (bo) console.warn(`[toy-othershare] t ${f.t.toFixed(2)} ${f.shot.kind} ${f.shot.subject} ${otherRayShare(cam, bo, posed[f.shot.subject], cin.aspect).toFixed(3)}`);
    }
    if (DEBUG_CAM && sub.k === 0) console.warn(`[toy-final] t ${f.t.toFixed(2)} ${f.shot.kind} pos ${cam.pos.toArray().map((x) => x.toFixed(3))} target ${cam.target.toArray().map((x) => x.toFixed(3))} fov ${cam.fov.toFixed(1)}`);
    if (DEBUG_CAM && sub.k === 0) for (const [id, c] of this.chars) console.warn(`[toy-cam] t ${f.t.toFixed(2)} ${id} real ${c.headWorld().toArray().map((x) => x.toFixed(2))} approx ${this.perf.approxHeadAt(id, f.t)?.toArray().map((x) => x.toFixed(2))}`);
    const close = f.shot.kind === 'close';
    const insert = f.shot.kind === 'insert';
    this.lastCam = cam;
    // (the played camera and what it is on, for the camera sweep: tools/toycam/roomsweep.mts)
    if (typeof window !== 'undefined')
      (window as unknown as { __toyPlayed?: Record<string, unknown> }).__toyPlayed = {
        t0: f.shot.t0, t1: f.shot.t1, kind: playedKind(f.shot.kind, plan), subject: f.shot.subject, other: f.shot.other,
        pos: cam.pos.toArray(), target: cam.target.toArray(), fov: cam.fov, pull: plan.pull, rise: plan.rise, swing: plan.swing, wide: plan.wide, otsOwn: plan.otsOwn,
        heads: Object.fromEntries([...this.chars].map(([id, c]) => [id, { head: c.headWorld().toArray(), eye: c.eyeWorld().toArray(), crown: c.crownWorld().toArray() }])),
      };
    // (a forced or free camera keeps one aperture across the film's cuts)
    // (a face's wider aperture: R3_LENS; by the shot as it plays)
    const played = playedKind(f.shot.kind, plan);
    const r3Ap = R3_OFF || FORCE_CAM || FREE_CAM ? 0 : played === 'close' ? R3_LENS.close : played === 'single' ? R3_LENS.single : played === 'ots' ? R3_LENS.ots : played === 'two' ? R3_LENS.two : 0;
    cin.shot(cam.pos, cam.target, { fov: cam.fov, focus: cam.focus, aperture: r3Ap || (FORCE_CAM ? 0.0024 : insert ? INSERT.aperture : close ? 0.0042 : single ? 0.0036 : 0.0024) });
    // (r3:light2: the city's small lights draw their own lens discs: set-city.ts CITY_LENS)
    CITY_LENS.aperture = cin.samples > 1 ? cin.lens.aperture : 0;
    CITY_LENS.focus = cin.lens.focus;
    // (the aperture samples centred on the lens axis whatever the frame's sub-frame count: Lens.centred, LENS_CENTRED)
    cin.lens.centred = LENS_CENTRED;
    // 5. props in hand, chairs, then the set
    // every prop is released unless a hand has it this sub-frame (holds are per frame, never sticky)
    const byProp = new Map(holds.map((h) => [h.prop, h.grip] as const));
    for (const name of Object.keys(PROP_REST)) this.set.hold(name, byProp.get(name) ?? null);
    for (const seat of ['chair-june', 'chair-felix']) this.set.chairSlide?.(seat, this.chairOut(f, seat));
    // (the pendant's softer shadows on a face: not under a forced or free camera, which holds across the film's cuts)
    this.set.faceShot?.(!FORCE_CAM && (f.shot.kind === 'close' || f.shot.kind === 'single' || f.shot.kind === 'ots'));
    this.set.update(f, sub);
    if (DEBUG_PROP && sub.k === 0) {
      const pr = this.set.prop(DEBUG_PROP);
      const h = holds.find((x) => x.prop === DEBUG_PROP);
      for (const [id, c] of this.chars) console.warn(`[toy-prop] ${id} handL ${new THREE.Vector3().setFromMatrixPosition(c.handWorld('L')).toArray().map((x) => x.toFixed(3))} handR ${new THREE.Vector3().setFromMatrixPosition(c.handWorld('R')).toArray().map((x) => x.toFixed(3))} hold grip ${h?.grip ? new THREE.Vector3().setFromMatrixPosition(h.grip).toArray().map((x) => x.toFixed(3)) : '-'}`);
      if (pr) console.warn(`[toy-prop] t ${f.t.toFixed(2)} ${DEBUG_PROP} at ${(pr.obj.updateWorldMatrix(true, false), new THREE.Vector3().setFromMatrixPosition(pr.obj.matrixWorld)).toArray().map((x) => x.toFixed(3))} up ${new THREE.Vector3(0, 1, 0).applyQuaternion(pr.obj.getWorldQuaternion(new THREE.Quaternion())).toArray().map((x) => x.toFixed(2))} visible ${pr.obj.visible} held ${h ? (h.grip ? 'grip' : 'set') : 'no'} by ${Object.entries(f.state.actors).filter(([, a]) => a.hold.L === DEBUG_PROP || a.hold.R === DEBUG_PROP).map(([id, a]) => id + (a.hold.L === DEBUG_PROP ? 'L' : 'R'))}`);
    }
    // 6. light the eyes and the skin glow
    this.lightCast(cin, f);
    // (&toycamdebug: where each face's eyes and cheeks land in the frame, 0..1 of its width and height, for
    // measuring skin exposure parity on the rendered frame with tools/facelum.py)
    if (DEBUG_CAM && sub.k === 0) {
      // (the shot's own camera at this aspect: the cinema camera's lens and aspect are applied later in the frame)
      const pc = camOf(cam, cin.aspect);
      const uv = (w: THREE.Vector3) => {
        const v = w.clone().project(pc);
        return `${((v.x + 1) / 2).toFixed(4)},${((1 - v.y) / 2).toFixed(4)}${v.z > 1 || v.z < -1 ? '!' : ''}`;
      };
      for (const [id, c] of this.chars) if (c.root.visible) console.warn(`[toy-face] t ${f.t.toFixed(2)} ${id} eye ${uv(c.eyeWorld())} cheekL ${uv(c.cheekWorld(1))} cheekR ${uv(c.cheekWorld(-1))} face ${uv(c.faceWorld())}`);
    }
    for (const c of this.chars.values()) c.setEnvLevel(this.set.envLevel ?? 1);
    // 7. grade
    cin.scene.background = new THREE.Color(0x05070b);
    const G = cin.grade;
    G.exposure = 0.95;
    G.bloom = 0.11;
    G.bloomRadius = 0.75;
    G.halation = 0.1;
    G.vignette = 0.28;
    G.aberration = 0.1;
    G.grain = 0.02;
    G.contrast = 1.04;
    G.saturation = 1.04;
    G.lift = [0.004, 0.005, 0.009];
    if (!R3_OFF) {
      // (the film curve: R3_GRADE)
      G.film = R3_GRADE.film;
      G.filmContrast = R3_GRADE.contrast;
      G.filmToe = R3_GRADE.toe;
      G.saturation *= R3_GRADE.sat;
      G.bloomThreshold = R3_GRADE.bloomAt;
      // (the lens's copies filled: R3_LENS)
      G.dofFill = R3_LENS.fill;
    }
    this.set.grade?.(G, f);
  }

  /** the eye-line cheat's camera (on the Blocking's approximate heads) and the performer's context, at f.t */
  private cheatCtx(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number, marks = false) {
    // (the Blocking's estimate of each head, approxHeadPure: continuous. Read off the marks, a walk's head stood at its
    // destination from the moment it was queued, and the cheat's camera, and every face cheated to it, stepped.
    // `marks`: as the marks put them, for the plans: see shotPlan)
    // (at the output frame's own time, the same for all its sub-frames: anything that changes it, a walk arriving or a
    // cue, changes it between frames, not inside one. 06's close at 2.2 s: the cheat's camera moved 1.4 m between two
    // sub-frames as Felix's walk ended, both heads on one spot, and his look point with it, 17 cm: a snap of his brows)
    const tc = Math.max(0, f.frameT ?? f.t);
    const state = tc === f.t ? f.state : this.scene.blocking.at(tc);
    const approx: Record<string, THREE.Vector3> = {};
    for (const id of this.chars.keys()) {
      const st = state.actors[id];
      if (!st || !(st.present || st.u < 1)) continue;
      const h = marks ? null : approxHeadPure(this.scene, id, tc);
      if (h) {
        approx[id] = h;
        continue;
      }
      const seated = st.posture === 'sit' && (st.to === 'chair-june' || st.to === 'chair-felix');
      // (the actor's own spot at a mark where they have one: Felix's at the table, as the cast stands him)
      const m = seated ? { x: SEATS[st.to as 'chair-june'].hip[0], z: SEATS[st.to as 'chair-june'].hip[2] } : markSpot(st.to, 0, id);
      approx[id] = V(m.x, seated ? 1.12 : 1.45, m.z);
    }
    const heads0: Record<string, THREE.Vector3> = Object.keys(approx).length ? approx : { X: V(0, 1.2, 0) };
    const wide0 = this.chooseWide(f, cams, P, aspect);
    let cam0 = frameShot(f.shot, heads0, { wide: wide0, portrait: P, scale: HEAD, t: tc });
    const single = f.shot.kind === 'single' || f.shot.kind === 'close' || f.shot.kind === 'ots';
    // (the cheat's camera on the shot's planned side of the line, or at a held OTS's own camera: from the unplanned
    // framing it flipped sides as the pair passed or crossed the line, and every face cheated to it stepped, 14's Felix
    // 1.8 cm at 13.33 s as June walked past him, 18's near-line shots. The released films keep the cheat they had)
    // (the cheat's camera is the shot's own, its plan's camera on the approximate heads: CHEAT_REAL)
    // (and the films released with it: APPROVED_RULES cheat)
    const rule = !!APPROVED_RULES[this.scene.id]?.cheat;
    const two = f.shot.kind === 'two' && CHEAT_REAL;
    if (!marks && (single || two) && !this.planning) {
      const pl = this.shotPlan(f, { cam: cam0.pos, cheat: 0, target: () => null, grip: () => null, box: () => null, present: () => false }, cams, P, aspect);
      const free = !pl.approved || rule;
      if (CHEAT_REAL) cam0 = this.cheatCam(f, heads0, wide0, P, aspect, pl, tc);
      else if (!single) {
        // (a two-shot keeps its unplanned framing outside CHEAT_REAL, as before it)
      } else if (free && pl.otsHold) cam0 = { ...cam0, pos: pl.otsHold.clone() };
      else if (free && pl.sideAt) cam0 = frameShot(f.shot, heads0, { wide: { ...wide0, pos: pl.sideAt }, portrait: P, scale: HEAD, t: tc });
    }
    const ctx: PerformCtx = {
      cam: cam0.pos,
      side: cams.wide?.pos,
      cheat: single ? 0.12 : EYE_CHEAT,
      target: () => null,
      grip: (name, second) => {
        const p = this.set.prop(name);
        if (!p) return null;
        return (second ? p.grip2 : p.grip) ?? p.grip;
      },
      box: (name) => this.localBox(name),
      present: (name) => this.set.presentAt?.(name, f) ?? this.set.prop(name)?.obj.visible ?? false,
    };
    return { ctx, cam0, heads0 };
  }

  /**
   * CHEAT_REAL: the shot's real camera as its pinned plan puts it, on the Blocking's approximate heads, for the eye-line
   * cheat. shotCam's steps that set where the lens stands (the plan's wide or side of the line, the stand-in for whom a
   * single's subject looks at, the OTS pose and its hold, the swing round the subject, its rise and dolly) without the
   * ones that read the posed cast (the crown's headroom, the portrait single's size, the eye band, the look room): those
   * move the frame by centimetres, and reading them would feed the last frame's pose back into this one's eyes
   */
  private cheatCam(f: StageFrame, heads0: Record<string, THREE.Vector3>, wide0: CamPose, P: boolean, aspect: number, plan: ShotPlan, tc: number): CamPose {
    const kind = playedKind(f.shot.kind, plan);
    const u = Math.max(0, Math.min(1, (tc - f.shot.t0) / Math.max(0.01, f.shot.t1 - f.shot.t0)));
    const shot = { ...f.shot, kind, u } as typeof f.shot;
    let base = plan.base ?? wide0;
    if (plan.sideAt && (kind === 'single' || kind === 'close' || kind === 'ots')) base = { ...base, pos: plan.sideAt.clone() };
    const heads = kind === 'single' || kind === 'close' ? this.standIn(f.shot, heads0, tc) : heads0;
    let cam = frameShot(shot, heads, { wide: base, portrait: P, scale: HEAD, t: tc });
    const a = f.shot.subject ? heads[f.shot.subject] : undefined;
    const b = f.shot.other ? heads[f.shot.other] : undefined;
    if (kind === 'ots' && a && b && plan.ots) {
      cam = otsPose(a, b, base.pos, P, plan.ots.D, plan.ots.th, plan.ots.hk, shot, plan.ots.fov, plan.ots.third);
      if (plan.otsHold) cam = { ...cam, pos: plan.otsHold.clone().lerp(cam.target, 0.1 * shot.push * Math.min(1, u)) };
    }
    if ((kind === 'close' || kind === 'single') && a && plan.adj) cam = adjustCam(cam, a, swingAt(plan.adj, tc), plan.adj.k, plan.adj.dy, plan.adj.lead ?? 1, b, aspect, plan.adj.z ?? 1);
    // (kept in the room as frame() keeps the real one: 10's two-shot at the door, framed from the landing's side of the
    // line, stands 2.2 m out past the wall until it's brought in)
    cam = { ...cam, pos: cam.pos.clone(), target: cam.target.clone() };
    // (out past the wall on the landing's side with the door open: held inside the landing's box, not pulled into the
    // room. On the Blocking's approximate heads the cheat camera of a landing shot can stand just past the porch's edge
    // where the real one, on the posed heads, stands just inside it; pulled in along its line it landed beside the
    // faces, and the eye-line cheat jumped as it crossed back: 10's 9:16 OTS on Felix at 17.13, both heads 2-3 cm in
    // a sub-frame, Okafor's 12 deg. CHEAT_PORCH)
    const doorOpen = openness(f.state, 'door') > 0.02;
    if (doorOpen && cam.pos.x > PORCH.x0 + 0.05) {
      const m = CHEAT_PORCH;
      cam.pos.set(Math.min(cam.pos.x, PORCH.x1 - m), Math.min(cam.pos.y, PORCH.ceiling - m), Math.max(PORCH.z0 + m, Math.min(PORCH.z1 - m, cam.pos.z)));
      return cam;
    }
    const onPorch = cam.pos.x > PORCH.x0 + 0.05 && cam.pos.x < PORCH.x1 && cam.pos.z > PORCH.z0 && cam.pos.z < PORCH.z1 && cam.pos.y < PORCH.ceiling - 0.05;
    if (!(doorOpen && onPorch)) {
      keepInRoom(cam);
      keepOutOfSolids(cam);
    }
    return cam;
  }

  /**
   * an actor's body at the pose now as the QA's solids have it (qa.ts castSolids: the cranium, the neck, the chest, waist
   * and pelvis as capsules across the shoulders' line, the arms and legs as capsules joint to joint, the hands), or undefined
   */
  private bodyOf(id: string | undefined): Capsule[] | undefined {
    const c = id ? this.chars.get(id) : undefined;
    if (!c || !c.root.visible) return undefined;
    const d = DIMS[c.id], S = c.S;
    const j = (b: Parameters<ToyCharacter['jointWorld']>[0]) => c.jointWorld(b);
    const cap = (p0: THREE.Vector3, p1: THREE.Vector3, r: number): Capsule => ({ p0, p1, r });
    c.headGroup.updateWorldMatrix(true, false);
    const F = FACE[c.id].cranium, hk = V().setFromMatrixScale(c.headGroup.matrixWorld).x;
    const head = V(...F.c).applyMatrix4(c.headGroup.matrixWorld);
    const lat = j('upperR').sub(j('upperL')).setY(0);
    if (lat.lengthSq() < 1e-8) lat.set(1, 0, 0);
    lat.normalize();
    // (an ellipsoid as a capsule across: its width, its height for the radius)
    const ell = (p: THREE.Vector3, r: readonly number[]) => {
      const rr = Math.max(r[1], r[2]) * S, h = Math.max(0, r[0] * S - rr);
      return cap(p.clone().addScaledVector(lat, -h), p.clone().addScaledVector(lat, h), rr);
    };
    const out: Capsule[] = [cap(head, head, ((F.r[0] + F.r[1] + F.r[2]) / 3) * hk), cap(j('neck'), j('head'), d.neckR * 0.85 * S), ell(j('chest'), d.chestR), ell(j('spine'), d.waist), ell(j('hips'), d.pelvis)];
    for (const sd of ['L', 'R'] as const) {
      out.push(cap(j(`upper${sd}`), j(`fore${sd}`), d.upperR * S), cap(j(`fore${sd}`), j(`hand${sd}`), (d.upperR - 0.003) * S));
      out.push(cap(j(`thigh${sd}`), j(`shin${sd}`), d.thighR * S), cap(j(`shin${sd}`), j(`foot${sd}`), d.kneeR * S));
      const h = j(`hand${sd}`), fd = h.clone().sub(j(`fore${sd}`)).normalize();
      out.push(cap(h, h.clone().addScaledVector(fd, 0.07 * S * d.hand), 0.022 * S * d.hand));
    }
    return out;
  }

  /** an insert's prop's heart (where its macro close aims) with the cast posed at f: in the hand, or where it rests */
  private insertCenter(f: StageFrame, holds: PropHold[]): THREE.Vector3 | null {
    const name = (f.shot as { prop?: string }).prop;
    const p = name ? this.set.prop(name) : null;
    const bx = name ? this.insertBox(name) : null;
    if (!name || !p || !bx || FIXED_INSERTS[name]) return null;
    const h = holds.find((x) => x.prop === name && x.grip);
    let obj: THREE.Matrix4;
    if (h?.grip) obj = h.grip.clone().multiply(p.grip.clone().invert());
    else {
      // where it rests (or was put down) at this moment, from the Blocking (pure: the plan and the frame agree)
      const rest = this.perf.propRestAt(name, f.t);
      if (rest) obj = rest;
      else {
        p.obj.updateWorldMatrix(true, false);
        obj = p.obj.matrixWorld.clone();
      }
    }
    const cl = bx.getCenter(V());
    if (name === 'glass') cl.y = bx.min.y + (bx.max.y - bx.min.y) * INSERT.glassFocus;
    return cl.applyMatrix4(obj);
  }
  /** an insert's steady prop heart while the frame's camera is made (null otherwise) */
  private insertC: THREE.Vector3 | null = null;
  /** the set's wrapped master (set.ts WRAPPED_MASTER): set while the overture frames the kitchen it lands in */
  private wrapped: { cam: unknown } | null = null;
  /** the subject's steady hands, and eyes, crown and head, while the frame's camera is made (null otherwise) */
  private steadyHands: { L: THREE.Vector3; R: THREE.Vector3; w?: number } | null = null;
  private steadyFace: { eye: THREE.Vector3; eyeF: THREE.Vector3; crown: THREE.Vector3; head: THREE.Vector3 } | null = null;
  /** the subject's posed eyes over STEADY's window round this frame, with its weights (the close key's side: lightCast) */
  private steadyEyes: { p: THREE.Vector3; w: number }[] | null = null;
  private eyeSamples: { p: THREE.Vector3; w: number }[] = [];
  /** the subject's steady head less its posed one, while the shot's camera is made (portraitSingle, the crown) */
  private camShift: THREE.Vector3 | null = null;
  private steadyCache = new Map<string, Map<number, Record<string, THREE.Vector3>>>();
  /**
   * each head as the camera follows it (STEADY), for the shots framed on heads; null for the rest. Poses the cast at
   * the frame times round t (once each per shot: pose() is pure), so call it before posing the frame itself
   */
  /** CALM.rest's per-shot grid: each key smoothed over CALM.rest.smooth s, and each head's path length along that */
  private calmGrid = new WeakMap<Map<number, Record<string, THREE.Vector3>>, { sm: Map<number, Record<string, THREE.Vector3>>; path: Map<string, number[]>; i0: number }>();
  /**
   * CALM.rest: the followed keys at t, each a Gaussian average over `lock` s of its smoothed samples weighed by
   * exp(-½(Δpath/len)²), Δpath the travel of the head it belongs to (the subject's for the '@' keys) along its smoothed
   * path between the sample and t: inside a rest the head's sway and nods average out (the frame holds), across a move
   * the samples from before it drop out (the frame follows it, eased by the smoothing, and settles on the new rest)
   */
  private calmRest(f: StageFrame, m: Map<number, Record<string, THREE.Vector3>>, sample: (i: number) => Record<string, THREE.Vector3>) {
    const R = CALM.rest!;
    const dt = STEADY.dt;
    const t0 = f.shot.t0, t1 = f.shot.t1;
    const ia = Math.ceil(t0 / dt - 1e-6), ib = Math.floor(t1 / dt + 1e-6);
    let g = this.calmGrid.get(m);
    if (!g) this.calmGrid.set(m, (g = { sm: new Map(), path: new Map(), i0: ia }));
    const G = g;
    const smooth = (i: number) => {
      let r = G.sm.get(i);
      if (r) return r;
      const j0 = Math.max(ia, Math.ceil(i - (R.smooth * STEADY.span) / dt - 1e-6)), j1 = Math.min(ib, Math.floor(i + (R.smooth * STEADY.span) / dt + 1e-6));
      const acc: Record<string, THREE.Vector3> = {}, aw: Record<string, number> = {};
      for (let j = j0; j <= j1; j++) {
        const wt = Math.exp(-0.5 * (((j - i) * dt) / R.smooth) ** 2);
        for (const [id, h] of Object.entries(sample(j))) {
          (acc[id] ??= V()).addScaledVector(h, wt);
          aw[id] = (aw[id] ?? 0) + wt;
        }
      }
      for (const id of Object.keys(acc)) acc[id].multiplyScalar(1 / aw[id]);
      G.sm.set(i, (r = acc));
      return r;
    };
    // (each head's path length from the shot's start, on the grid)
    const pathTo = (id: string, i: number) => {
      let a = G.path.get(id);
      if (!a) G.path.set(id, (a = [0]));
      while (G.i0 + a.length - 1 < i) {
        const k = G.i0 + a.length;
        const p0 = smooth(k - 1)[id], p1 = smooth(k)[id];
        a.push(a[a.length - 1] + (p0 && p1 ? p0.distanceTo(p1) : 0));
      }
      return a[Math.max(0, i - G.i0)];
    };
    const ft = Math.min(Math.max(f.t, t0), t1) / dt;
    const fi = Math.floor(ft), fu = ft - fi;
    const subj = f.shot.subject;
    const out: Record<string, THREE.Vector3> = {}, ow: Record<string, number> = {};
    const j0 = Math.max(ia, Math.ceil(ft - (R.lock * STEADY.span) / dt - 1e-6)), j1 = Math.min(ib, Math.floor(ft + (R.lock * STEADY.span) / dt + 1e-6));
    const here: Record<string, number> = {};
    for (let j = j0; j <= j1; j++) {
      const r = smooth(j);
      const wt = Math.exp(-0.5 * (((j - ft) * dt) / R.lock) ** 2);
      for (const [id, h] of Object.entries(r)) {
        const owner = id.startsWith('@') ? subj : id;
        if (!owner) continue;
        here[owner] ??= Math.min(ib, fi) >= ia ? pathTo(owner, Math.max(ia, fi)) * (1 - fu) + pathTo(owner, Math.max(ia, Math.min(ib, fi + 1))) * fu : 0;
        const dp = (pathTo(owner, j) - here[owner]) / R.len;
        const w = wt * Math.exp(-0.5 * dp * dp);
        (out[id] ??= V()).addScaledVector(h, w);
        ow[id] = (ow[id] ?? 0) + w;
      }
    }
    for (const id of Object.keys(out)) out[id].multiplyScalar(1 / Math.max(1e-12, ow[id]));
    return out;
  }
  private steadyHeads(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number): Record<string, THREE.Vector3> | null {
    const k = f.shot.kind;
    const ins = k === 'insert' && !FIXED_INSERTS[(f.shot as { prop?: string }).prop ?? ''];
    if (NO_STEADY || FORCE_CAM || FREE_CAM || !(k === 'single' || k === 'close' || k === 'ots' || k === 'two' || ins)) return null;
    const key = `${f.shot.t0}|${P}|${aspect.toFixed(3)}`;
    let m = this.steadyCache.get(key);
    if (!m) {
      // (one shot at a time: the renderer goes through them in order)
      if (this.steadyCache.size > 2) this.steadyCache.clear();
      m = new Map();
      this.steadyCache.set(key, m);
    }
    const w = STEADY.sigma * STEADY.span;
    const i0 = Math.ceil((f.t - w) / STEADY.dt - 1e-6), i1 = Math.floor((f.t + w) / STEADY.dt + 1e-6);
    const sum: Record<string, THREE.Vector3> = {};
    const ws: Record<string, number> = {};
    const eyes: { p: THREE.Vector3; w: number }[] = [];
    this.eyeSamples = eyes;
    const sample = (i: number) => {
      const g = Math.max(0, i * STEADY.dt);
      let hs = m!.get(i);
      if (!hs) {
        const fs = frameAtT(f, g);
        const holds = this.perf.pose(fs, this.cheatCtx(fs, cams, P, aspect).ctx);
        hs = this.headsNow();
        // (and the subject's hands, for a portrait close's pull toward a held page: the reach for the phone swung the
        // aim 5 cm a frame and stopped it dead, 11 at 43.9 s)
        const sc = f.shot.subject ? this.chars.get(f.shot.subject) : undefined;
        if (sc && sc.root.visible) {
          hs['@handL'] = new THREE.Vector3().setFromMatrixPosition(sc.handWorld('L'));
          hs['@handR'] = new THREE.Vector3().setFromMatrixPosition(sc.handWorld('R'));
          // (the eyes and the crown too: a nod moves them round the head's centre, and the frame's headroom with them)
          hs['@eye'] = sc.eyeWorld();
          // (and the eyes' front, on the face's surface, where the eye-line reads: EYE_BAND)
          hs['@eyeF'] = eyeFront(sc);
          hs['@crown'] = sc.crownWorld();
        }
        if (ins) {
          const c = this.insertCenter(fs, holds);
          if (c) hs['@prop'] = c;
        }
        m!.set(i, hs);
      }
      return hs;
    };
    for (let i = i0; i <= i1; i++) {
      const hs = sample(i);
      // (the Gaussian less its value at the window's edge: a moment entering or leaving the window comes in at no
      // weight, where the cut-off Gaussian stepped the camera by ~1% of a head's move as each one crossed, 1-2 px at 1080p
      // twice a frame: seen once a frame took 24 sub-frames, STROBE)
      const wt = Math.max(0, Math.exp(-0.5 * ((i * STEADY.dt - f.t) / STEADY.sigma) ** 2) - Math.exp(-0.5 * STEADY.span ** 2));
      if (hs['@eye'] && wt > 0) eyes.push({ p: hs['@eye'], w: wt });
      for (const [id, h] of Object.entries(hs)) {
        (sum[id] ??= V()).addScaledVector(h, wt);
        ws[id] = (ws[id] ?? 0) + wt;
      }
    }
    for (const id of Object.keys(sum)) sum[id].multiplyScalar(1 / ws[id]);
    // (CALM: a close, single, OTS or two-shot frames each head at its average over the shot, following only a real move)
    const calm = !CALM.off && (k === 'close' || k === 'single' || k === 'ots' || k === 'two');
    if (calm) {
      const avg = (sg: number) => {
        const j0 = Math.max(Math.ceil((f.t - sg * STEADY.span) / STEADY.dt - 1e-6), Math.ceil(f.shot.t0 / STEADY.dt - 1e-6));
        const j1 = Math.min(Math.floor((f.t + sg * STEADY.span) / STEADY.dt + 1e-6), Math.floor(f.shot.t1 / STEADY.dt + 1e-6));
        const acc: Record<string, THREE.Vector3> = {}, aw: Record<string, number> = {};
        for (let i = j0; i <= j1; i++) {
          const hs = sample(i);
          const wt = Math.max(0, Math.exp(-0.5 * ((i * STEADY.dt - f.t) / sg) ** 2) - Math.exp(-0.5 * STEADY.span ** 2));
          if (!(wt > 0)) continue;
          for (const [id, h] of Object.entries(hs)) {
            (acc[id] ??= V()).addScaledVector(h, wt);
            aw[id] = (aw[id] ?? 0) + wt;
          }
        }
        for (const id of Object.keys(acc)) acc[id].multiplyScalar(1 / aw[id]);
        return acc;
      };
      const hold = avg(CALM.hold), follow = CALM.rest ? null : avg(CALM.follow);
      // (REST: each followed head held at its average over its own rest, the samples weighed down by how far the head
      // has travelled since: CALM.rest)
      const rest = CALM.rest ? this.calmRest(f, m!, sample) : null;
      for (const id of Object.keys(sum)) {
        // (the other in a close, single or OTS: held at their slow average, so the camera doesn't orbit the subject as
        // they walk round: 01's single of Felix swung 35 deg in 1.3 s as June went to her chair; a two-shot follows both)
        const other = k !== 'two' && !id.startsWith('@') && id !== f.shot.subject;
        const h = other ? hold[id] : rest ? rest[id] : follow![id];
        if (h) sum[id].copy(h);
      }
      if (DEBUG_SUB && f.shot.subject && sum[f.shot.subject]) console.warn(`[toy-calm] t ${f.t.toFixed(4)} ${f.shot.subject} ${sum[f.shot.subject].toArray().map((x) => x.toFixed(3))}`);
    }
    // (a close or single: the slow follow, with STEADY's quicker one only past the dead zone: STEADY_TALK)
    if (!calm && (k === 'close' || k === 'single') && STEADY_TALK.sigma > STEADY.sigma) {
      const st = STEADY_TALK.sigma, spt = st * STEADY.span;
      const j0 = Math.ceil((f.t - spt) / STEADY.dt - 1e-6), j1 = Math.floor((f.t + spt) / STEADY.dt + 1e-6);
      const slow: Record<string, THREE.Vector3> = {}, sw: Record<string, number> = {};
      for (let i = j0; i <= j1; i++) {
        const hs = sample(i);
        const wt = Math.max(0, Math.exp(-0.5 * ((i * STEADY.dt - f.t) / st) ** 2) - Math.exp(-0.5 * STEADY.span ** 2));
        for (const [id, h] of Object.entries(hs)) {
          (slow[id] ??= V()).addScaledVector(h, wt);
          sw[id] = (sw[id] ?? 0) + wt;
        }
      }
      for (const id of Object.keys(sum)) {
        if (!slow[id] || !(sw[id] > 0)) continue;
        const sl = slow[id].multiplyScalar(1 / sw[id]);
        const r = sum[id].clone().sub(sl);
        const ry = r.y;
        r.y = 0;
        sum[id].copy(sl).addScaledVector(r, smooth01((r.length() - STEADY_TALK.d0) / Math.max(1e-6, STEADY_TALK.d1 - STEADY_TALK.d0)));
        sum[id].y += ry * smooth01((Math.abs(ry) - STEADY_TALK.d0y) / Math.max(1e-6, STEADY_TALK.d1y - STEADY_TALK.d0y));
      }
    }
    // (a big move of the subject: the slower follow, STEADY_BIG, blended in by the move's size)
    const subj = f.shot.subject;
    if (!calm && !NO_STEADY_BIG && (k === 'single' || k === 'close' || k === 'ots') && subj && sum[subj] && STEADY_BIG.sigma > STEADY.sigma) {
      const sb = STEADY_BIG.sigma, spb = sb * STEADY.span;
      const j0 = Math.ceil((f.t - spb) / STEADY.dt - 1e-6), j1 = Math.floor((f.t + spb) / STEADY.dt + 1e-6);
      const big: Record<string, THREE.Vector3> = {}, bw: Record<string, number> = {};
      const pts: { h: THREE.Vector3; w: number }[] = [];
      for (let i = j0; i <= j1; i++) {
        const hs = sample(i);
        const wt = Math.max(0, Math.exp(-0.5 * ((i * STEADY.dt - f.t) / sb) ** 2) - Math.exp(-0.5 * STEADY.span ** 2));
        for (const [id, h] of Object.entries(hs)) {
          (big[id] ??= V()).addScaledVector(h, wt);
          bw[id] = (bw[id] ?? 0) + wt;
        }
        if (hs[subj]) pts.push({ h: hs[subj], w: wt });
      }
      for (const id of Object.keys(big)) big[id].multiplyScalar(1 / bw[id]);
      let r2 = 0, ww = 0;
      for (const p of pts) {
        r2 += p.w * p.h.distanceToSquared(big[subj]);
        ww += p.w;
      }
      const bl = ww > 0 ? smooth01((Math.sqrt(r2 / ww) - STEADY_BIG.r0) / (STEADY_BIG.r1 - STEADY_BIG.r0)) : 0;
      if (DEBUG_SUB) console.warn(`[toy-steadybig] t ${f.t.toFixed(3)} spread ${(ww > 0 ? Math.sqrt(r2 / ww) : 0).toFixed(3)} blend ${bl.toFixed(2)}`);
      if (bl > 0) for (const id of Object.keys(sum)) if (big[id]) sum[id].lerp(big[id], bl);
    }
    // (a portrait close or single with a page in hand: which hand the aim leans to, PAGE_HAND, averaged over
    // PAGE_HAND_SIGMA, so hands passing in height turn the aim over most of a second, not a frame)
    const sub = subj;
    if (P && (k === 'close' || k === 'single') && sub && this.pageWeight(sub, f.t) > 0) {
      const sp = PAGE_HAND_SIGMA * STEADY.span;
      const j0 = Math.ceil((f.t - sp) / STEADY.dt - 1e-6), j1 = Math.floor((f.t + sp) / STEADY.dt + 1e-6);
      let sw = 0, sww = 0;
      for (let i = j0; i <= j1; i++) {
        const hs = sample(i);
        const L = hs['@handL'], R = hs['@handR'];
        if (!L || !R) continue;
        const wt = Math.max(0, Math.exp(-0.5 * ((i * STEADY.dt - f.t) / PAGE_HAND_SIGMA) ** 2) - Math.exp(-0.5 * STEADY.span ** 2));
        sw += smooth01((L.y - R.y + PAGE_HAND) / PAGE_HAND) * wt;
        sww += wt;
      }
      if (sww > 0) sum['@pageW'] = V(sw / sww, 0, 0);
    }
    return sum;
  }

  private followCache = new Map<string, Map<number, Record<string, FollowSample>>>();
  /**
   * FOLLOW: each actor's rig on the follow-through's grid (follow.ts FOLLOW.dt) before t, over the last FOLLOW.window s,
   * posed once per grid time per shot and aspect (as STEADY: pose() is pure, so call it before posing the frame itself)
   */
  private followFor(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number): Record<string, FollowSample[]> {
    if (NO_FOLLOW) return {};
    const key = `${f.shot.t0}|${P}|${aspect.toFixed(3)}`;
    let m = this.followCache.get(key);
    if (!m) {
      if (this.followCache.size > 2) this.followCache.clear();
      m = new Map();
      this.followCache.set(key, m);
    }
    const i0 = Math.ceil((f.t - FOLLOW.window) / FOLLOW.dt - 1e-6), i1 = Math.ceil(f.t / FOLLOW.dt - 1e-6) - 1;
    const out: Record<string, FollowSample[]> = {};
    for (let i = i0; i <= i1; i++) {
      let hs = m.get(i);
      if (!hs) {
        for (const c of this.chars.values()) c.follow = null;
        // (before the scene's start the cast stands as at 0)
        const fs = frameAtT(f, Math.max(0, i * FOLLOW.dt));
        this.perf.pose(fs, this.cheatCtx(fs, cams, P, aspect).ctx);
        hs = {};
        for (const [id, c] of this.chars) if (c.root.visible) hs[id] = c.followSample(i * FOLLOW.dt);
        m.set(i, hs);
      }
      for (const [id, s] of Object.entries(hs)) (out[id] ??= []).push(s);
    }
    return out;
  }

  private wideCache = new Map<string, CamPose>();
  /** the master for this shot (see pickWide), chosen once per shot */
  /** the first part of a shot resumed after a short cut-away (RESUME_CUT), or null */
  private resumeOf(sh: { kind: string; t0: number; subject?: string }) {
    if (sh.kind === 'insert' || sh.kind === 'establish') return null;
    const S = this.scene.director.shots;
    const i = S.findIndex((s) => s.t0 === sh.t0);
    if (i < 2) return null;
    const a = S[i - 2], b = S[i - 1];
    if (a.kind !== sh.kind || (a.subject ?? '') !== (sh.subject ?? '') || (b.subject ?? '') === (sh.subject ?? '') || b.t1 - b.t0 > RESUME_CUT) return null;
    return a;
  }
  private chooseWide(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number): CamPose {
    // (a wrapped kitchen's master is the frame the overture lands on, handed over as the set's wide: 00's last shot
    // cheats its faces to 01's opening lens. Neither a pin nor the search replaces it: d6d6e7a1's book-00 master, read
    // from 00 r1, turned Felix's look away from the lens at the cut into 01)
    if (this.wrapped?.cam && cams.wide) return cams.wide;
    const key = `${f.shot.t0}|${P}`;
    const hit = this.wideCache.get(key);
    if (hit) return hit;
    // (a shot resumed after a reaction cut keeps its first part's master, unless it has a pin of its own, a master's or a
    // plan's: RESUME_CUT)
    const r = FORCE_CAM ? null : this.resumeOf(f.shot);
    // (the pins match a shot by its start in the released timing: a retimed scene's times map back through beforeRetime)
    const at = { asp: P ? 'port' : 'land', kind: f.shot.kind, t0: beforeRetime(this.scene.timing, f.shot.t0), i: this.scene.director.shots.findIndex((s) => s.t0 === f.shot.t0) };
    const own = approvedFor(APPROVED_WIDES[this.scene.id], at) ?? pinnedPlan(this.scene, f.shot, at.asp);
    if (r && !own) {
      const first = this.chooseWide({ ...frameAtT(f, r.t0), shot: { ...r, u: 0 } }, cams, P, aspect);
      this.wideCache.set(key, first);
      return first;
    }
    const best = pickWide(this.scene, f.shot, cams, aspect);
    if (DEBUG_CAM) console.warn(`[toy-wide] ${f.shot.kind} ${f.shot.t0.toFixed(2)} pos ${best.pos.toArray().map((x) => x.toFixed(2))} fov ${best.fov.toFixed(1)}`);
    this.wideCache.set(key, best);
    return best;
  }

  private headsNow() {
    const heads: Record<string, THREE.Vector3> = {};
    for (const [id, c] of this.chars) if (c.root.visible) heads[id] = c.headWorld();
    return heads;
  }

  /**
   * a single or close whose other has gone (out the door) is framed toward whoever the subject looks at instead, if
   * they're on stage: 10's close on Felix after Okafor left, turned to June, was shot from Okafor's side, from behind
   */
  private standIn(shot: StageFrame['shot'], heads: Record<string, THREE.Vector3>, t: number): Record<string, THREE.Vector3> {
    if (!shot.subject || !shot.other || heads[shot.other] || !heads[shot.subject]) return heads;
    void t;
    // (whoever the subject looks at most over the shot, the same for every moment of it: a glance that ends mid-shot
    // mustn't swing the camera to the other side of them)
    const key = `${shot.t0}|${shot.subject}`;
    let look = this.lookOfShot.get(key);
    if (look === undefined) {
      const n = new Map<string, number>();
      for (let k = 0; k < 9; k++) {
        const tt = shot.t0 + ((Math.min(shot.t1, shot.t0 + 12) - shot.t0) * (k + 0.5)) / 9;
        const l = this.scene.blocking.at(tt).actors[shot.subject]?.look ?? this.scene.director.actor(shot.subject, tt).lookAt;
        if (l && l !== shot.other && l !== 'away') n.set(l, (n.get(l) ?? 0) + 1);
      }
      look = [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      this.lookOfShot.set(key, look);
    }
    return look && heads[look] ? { ...heads, [shot.other]: heads[look] } : heads;
  }
  private lookOfShot = new Map<string, string | null>();
  /**
   * where a single's subject looks for most of the shot when that's a place (LOOK_AT: 12's Felix down the hall to Ada's
   * door at 46.9 s), or null; its point at the shot's middle (LOOK_ROOM)
   */
  private lookRoomPoint(f: StageFrame): THREE.Vector3 | null {
    const shot = f.shot;
    if (!shot.subject) return null;
    const key = `${shot.t0}|${shot.subject}|${shot.kind}`;
    if (this.lookRoomOfShot.has(key)) return this.lookRoomOfShot.get(key)!;
    const n = new Map<string, number>();
    const t1 = Math.min(shot.t1, shot.t0 + 12);
    for (let k = 0; k < 9; k++) {
      const tt = shot.t0 + ((t1 - shot.t0) * (k + 0.5)) / 9;
      const l = this.scene.blocking.at(tt).actors[shot.subject]?.look ?? this.scene.director.actor(shot.subject, tt).lookAt;
      if (l) n.set(l, (n.get(l) ?? 0) + 1);
    }
    const [name, cnt] = [...n.entries()].sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
    let p: THREE.Vector3 | null = null;
    // (places only, LOOK_AT: a thing in the hand, 17's letter, moved the frame off the face it was reading toward the
    // other's sleeve at the edge)
    if (name && cnt >= LOOK_ROOM.most && name in LOOK_AT && !this.chars.has(name)) p = this.perf.targetPoint(name, frameAtT(f, (shot.t0 + t1) / 2), null)?.clone() ?? null;
    this.lookRoomOfShot.set(key, p);
    if (DEBUG_CAM && p) console.warn(`[toy-lookroom] ${shot.kind} ${shot.subject} ${shot.t0.toFixed(2)} looks at ${name} (${cnt}/9)`);
    return p;
  }
  private lookRoomOfShot = new Map<string, THREE.Vector3 | null>();
  /** &toysidediff: per shot, the frames whose master's side of the line differs from the plan's held side (SIDE_LOCK) */
  private sideDiff(f: StageFrame, kind: string, heads: Record<string, THREE.Vector3>, raw: THREE.Vector3, held: THREE.Vector3) {
    const a = f.shot.subject ? heads[f.shot.subject] : undefined, b = f.shot.other ? heads[f.shot.other] : undefined;
    if (!a || !b) return;
    const g = globalThis as { __toySideDiff?: Record<string, { n: number; diff: number; t0?: number; t1?: number }> };
    const key = `${f.shot.t0.toFixed(2)} ${kind} ${f.shot.subject}`;
    const e = ((g.__toySideDiff ??= {})[key] ??= { n: 0, diff: 0 });
    e.n++;
    if (sideOf(a, b, raw).dot(sideOf(a, b, held)) < 0) {
      e.diff++;
      e.t0 ??= f.t;
      e.t1 = f.t;
    }
  }
  /** the camera for the shot on screen, on posed heads, with the shot's plan applied */
  private shotCam(f: StageFrame, heads: Record<string, THREE.Vector3>, base: CamPose, P: boolean, aspect: number, plan: ShotPlan, holds: PropHold[] = []): CamPose {
    const kind = playedKind(f.shot.kind, plan);
    const shot = kind === f.shot.kind ? f.shot : ({ ...f.shot, kind } as typeof f.shot);
    // (a single, close or OTS is framed from its plan's side of the line however near the line the master stands)
    if (plan.sideAt && (kind === 'single' || kind === 'close' || kind === 'ots')) {
      if (SIDE_DIFF) this.sideDiff(f, kind, kind === 'ots' ? heads : this.standIn(f.shot, heads, f.t), base.pos, plan.sideAt);
      base = { ...base, pos: plan.sideAt.clone() };
    }
    if (kind === 'single' || kind === 'close') heads = this.standIn(f.shot, heads, f.t);
    let cam = frameShot(shot, heads, { wide: base, portrait: P, scale: HEAD, t: f.t });
    if (kind === 'insert') return this.insertCam(f, base, P, holds, plan.insertAng) ?? cam;
    const a = f.shot.subject ? heads[f.shot.subject] : undefined;
    const b = f.shot.other ? heads[f.shot.other] : undefined;
    if (kind === 'ots' && a && b && plan.ots) {
      cam = otsPose(a, b, base.pos, P, plan.ots.D, plan.ots.th, plan.ots.hk, f.shot, plan.ots.fov, plan.ots.third);
      // (held where the shot's middle put it, panning with the subject: OTS_HOLD)
      if (plan.otsHold) {
        const pos = plan.otsHold.clone().lerp(cam.target, 0.1 * f.shot.push * Math.min(1, f.shot.u));
        cam = { ...cam, pos, focus: pos.distanceTo(a) };
      }
    }
    if (P && (kind === 'close' || kind === 'single')) cam = this.portraitSingle({ ...f, shot }, cam) ?? cam;
    if ((kind === 'close' || kind === 'single') && a && plan.adj) {
      const crown = this.steadyFace ? this.steadyFace.crown.clone() : f.shot.subject ? this.chars.get(f.shot.subject)?.crownWorld() : undefined;
      if (crown && this.camShift && !this.steadyFace) crown.add(this.camShift);
      cam = adjustCam(cam, a, swingAt(plan.adj, f.t), plan.adj.k, plan.adj.dy, plan.adj.lead ?? 1, b, aspect, plan.adj.z ?? 1, crown);
      // (a pinned close whose subject bows past the eye-line band in its held frame: its base framing a little higher, LIFT)
      if (plan.adj.lift) cam = liftCam(cam, plan.adj.lift);
      if (DEBUG_CAM && crown) console.warn(`[toy-tangent] ${kind} ${f.shot.subject} ${f.t.toFixed(2)} share ${tangentShare(cam, a, crown, aspect, true, f.shot.subject ? this.skullOf(f.shot.subject) : undefined).toFixed(3)}`);
    }
    // (looking at something that isn't the other, out of the frame's near edge: the room goes to the side he looks to)
    if ((kind === 'close' || kind === 'single') && a && (!plan.approved || APPROVED_RULES[this.scene.id]?.room)) {
      const lp = this.lookRoomPoint(f);
      if (lp) cam = lookRoom(cam, a, lp, aspect, P, f.shot);
    }
    // (the subject's eyes kept inside the eye-line band's lower edge: EYE_BAND, on the steady eyes)
    if ((kind === 'close' || kind === 'single' || kind === 'ots') && a && !EYE_BAND.off) {
      const sc = f.shot.subject ? this.chars.get(f.shot.subject) : undefined;
      const eye = this.steadyFace ? this.steadyFace.eyeF : sc ? eyeFront(sc) : undefined;
      if (eye) cam = eyeBand(cam, eye, aspect, P);
      if (DEBUG_CAM && eye && sc) console.warn(`[toy-eyeband] t ${f.t.toFixed(2)} ${kind} ${f.shot.subject} steady ${eyeV(cam, eye, aspect).toFixed(4)} posed ${eyeV(cam, eyeFront(sc), aspect).toFixed(4)}`);
    }
    // (swung round the subject where straight back was blocked: R3_PULL.swings)
    if ((kind === 'close' || kind === 'single') && plan.swing && a) cam = swingAbout(cam, a, plan.swing);
    // (raised toward an upturned face: R3_PULL.rise; the aim stays)
    if ((kind === 'close' || kind === 'single') && plan.rise) cam = { ...cam, pos: cam.pos.clone().setY(cam.pos.y + plan.rise) };
    // (the longer lens and the eyes on the upper third: R3_FRAME; a 9:16 close or single is sized in portraitSingle)
    if ((kind === 'close' || kind === 'single' || kind === 'ots') && a && !R3_FRAME.off) {
      const sc = f.shot.subject ? this.chars.get(f.shot.subject) : undefined;
      const eye = this.steadyFace ? this.steadyFace.eyeF : sc ? eyeFront(sc) : undefined;
      let crown = this.steadyFace ? this.steadyFace.crown : sc ? sc.crownWorld() : undefined;
      // (a top-knot, hair more than `knot.min` m over the cranium, may leave the frame, as June's does in the reference's
      // closes: the headroom is then kept over the hair on the skull, `knot.keep` over the cranium; with the knot counted,
      // her eyes stayed at 44%. Felix's lifted front, under `min`, stays whole)
      // (r3:light2: now the knot stays whole: a looser lens and the headroom over the knot's top, R3_FRAME.knot)
      let knot = false;
      if (crown && sc) {
        const cr = FACE[sc.id].cranium;
        const over = sc.headGroup.worldToLocal(sc.crownWorld()).y - (cr.c[1] + cr.r[1]);
        if (over > R3_FRAME.knot.min) {
          if (R3_FRAME.knot.whole) knot = true;
          else crown = crown.clone().addScaledVector(UP_V, -(over - R3_FRAME.knot.keep) * sc.headGroup.getWorldScale(V()).y);
        }
      }
      // (the longer lens by how much smaller the subject's head is than the toy's: Okafor and Ada keep the old lens)
      const small = sc ? Math.max(0, Math.min(1, (1 - DIMS[sc.id].headScale) / 0.22)) : 0;
      const z = (P && kind !== 'ots') || (kind === 'ots' && plan.otsOwn) ? 1 : P ? R3_FRAME.otsPort : R3_FRAME.zoom[kind] ?? 1;
      // (a reader's wider lens: R3_PULL.read)
      if (eye) cam = r3Frame(cam, eye, crown, aspect, P, ((1 + (z - 1) * small) * (knot && !P && kind !== 'ots' ? R3_FRAME.knot.zoom : 1)) / (kind === 'ots' ? 1 : (plan.wide ?? 1)), kind !== 'ots' && (plan.wide ?? 1) > 1.02 ? R3_PULL.read.eyes : undefined, knot && kind !== 'ots');
    }
    // (a reader's medium holds the reader near the frame's middle: R3_PULL.read.centre)
    if ((kind === 'close' || kind === 'single') && a && (plan.wide ?? 1) > 1.02 && R3_PULL.read.centre < 0.5) {
      const e = a.clone().applyMatrix4(camOf(cam, aspect).matrixWorldInverse);
      if (e.z < -0.05) {
        const tanH = Math.tan((cam.fov * Math.PI) / 360) * aspect;
        const off = e.x / -e.z / tanH / 2;
        const lim = R3_PULL.read.centre;
        if (Math.abs(off) > lim) {
          const turn = Math.atan(off * 2 * tanH) - Math.atan(Math.sign(off) * lim * 2 * tanH);
          const d = cam.target.clone().sub(cam.pos).applyAxisAngle(UP_V, -turn);
          cam = { ...cam, target: cam.pos.clone().add(d) };
        }
      }
    }
    // (and stepped back on a longer lens: R3_PULL)
    if ((kind === 'close' || kind === 'single') && a && (plan.pull ?? 1) > 1) cam = pullBack(cam, a, plan.pull!);
    // (a pinned wide that holds still: HOLD_WIDES)
    if ((kind === 'establish' || kind === 'wide') && !holdsWide(this.scene.id, P ? 'port' : 'land', beforeRetime(this.scene.timing, f.shot.t0))) cam = followAim(this.scene, f.shot, cam, f.t, aspect, base);
    return cam;
  }

  /**
   * an insert: a macro close on a prop (ShotCue.prop), from the master's side, a little above it, the holder's
   * hand welcome in frame; focused at the prop's heart (the glass: up at the water line where the ice cube floats);
   * a slow push in
   */
  private insertCam(f: StageFrame, base: CamPose, P: boolean, holds: PropHold[], planned?: number, search = false, blocksOnly = false, extraBlocks?: number[]): (CamPose & { ang?: number; blocks?: number[] }) | null {
    const name = (f.shot as { prop?: string }).prop;
    const p = name ? this.set.prop(name) : null;
    const bx = name ? this.insertBox(name) : null;
    if (name && FIXED_INSERTS[name]) return this.fixedInsertCam(name, f, base, P);
    if (!name || !p || !bx) return null;
    const h = holds.find((x) => x.prop === name && x.grip);
    // (at the frame itself, the prop's heart as the camera follows it: STEADY, as for heads)
    const C = this.insertC ? this.insertC.clone() : this.insertCenter(f, holds);
    if (!C) return null;
    const size = bx.getSize(V()).length();
    const fov = P ? INSERT.fovPort : INSERT.fovLand;
    const Vh = (P ? INSERT.heightPort : INSERT.heightLand) * Math.max(1, size / 0.16);
    const push = f.shot.push * smooth01(f.shot.u);
    const dist = (Vh / 2 / Math.tan((fov * Math.PI) / 360)) * (1 - INSERT.push * push);
    // side-on, near the water line: the angle round the prop with nothing between the lens and it (the holder's
    // arms, anyone else), the holding hand behind it (only its fingertips show), the master's side preferred
    const master = base.pos.clone().sub(C).setY(0).normalize();
    let away: THREE.Vector3 | null = null;
    const holder = f.shot.subject ? this.chars.get(f.shot.subject) : undefined;
    if (h && holder) {
      const st = f.state.actors[f.shot.subject!];
      const side: 'L' | 'R' = st?.hold?.L === name ? 'L' : 'R';
      // the open side of a held cup is opposite the palm: out along the palm's normal, through the cup
      const hm = holder.handWorld(side);
      const yb = new THREE.Vector3().setFromMatrixColumn(hm, 1).normalize();
      const a = yb.setY(0);
      if (a.lengthSq() > 1e-6) away = a.normalize();
    }
    // the segments that could stand in the way: every visible actor's arms and head
    const segs: [THREE.Vector3, THREE.Vector3, number][] = [];
    const holdSide = h && holder ? (f.state.actors[f.shot.subject!]?.hold?.L === name ? 'L' : 'R') : null;
    for (const c of this.chars.values()) {
      if (!c.root.visible) continue;
      for (const sd of ['L', 'R'] as const) {
        segs.push([c.jointWorld(`upper${sd}`), c.jointWorld(`fore${sd}`), 0.06]);
        segs.push([c.jointWorld(`fore${sd}`), c.jointWorld(`hand${sd}`), 0.055]);
        // the hand itself, wrist to fingertips (not the one round the prop: it may show, as a sliver)
        if (c === holder && sd === holdSide) continue;
        const hmw = c.handWorld(sd);
        const o = new THREE.Vector3().setFromMatrixPosition(hmw);
        const z = new THREE.Vector3().setFromMatrixColumn(hmw, 2).normalize();
        segs.push([o, o.clone().addScaledVector(z, 0.11 * (c.S / 1.45)), 0.04]);
      }
      segs.push([c.headWorld(), c.headWorld(), 0.24]);
    }
    // (and the hands and forearms that could show through it from behind: INSERT_BEHIND)
    const backs: [THREE.Vector3, THREE.Vector3][] = [];
    for (const c of this.chars.values()) {
      if (!c.root.visible) continue;
      for (const sd of ['L', 'R'] as const) {
        if (c === holder && sd === holdSide) continue;
        const hmw = c.handWorld(sd);
        const o = new THREE.Vector3().setFromMatrixPosition(hmw);
        const z = new THREE.Vector3().setFromMatrixColumn(hmw, 2).normalize();
        backs.push([c.jointWorld(`fore${sd}`), c.jointWorld(`hand${sd}`)], [o, o.clone().addScaledVector(z, 0.11 * (c.S / 1.45))]);
      }
    }
    const propR = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z) / 2;
    // (its box's bottom and top from C, upright: C is the box's middle, or the glass's water line, insertCenter)
    const cy = name === 'glass' ? bx.min.y + (bx.max.y - bx.min.y) * INSERT.glassFocus : (bx.min.y + bx.max.y) / 2;
    const fovI = P ? INSERT.fovPort : INSERT.fovLand;
    const VhI = (P ? INSERT.heightPort : INSERT.heightLand) * Math.max(1, size / 0.16);
    const distI = VhI / 2 / Math.tan((fovI * Math.PI) / 360);
    let dirH = master, bestC = Infinity, bestAng = 0;
    const blocks: number[] = [];
    const tried: { k: number; d: THREE.Vector3; cost: number; behind: number }[] = [];
    if (planned !== undefined && !search) dirH = master.clone().applyAxisAngle(V(0, 1, 0), planned);
    else for (let k = -INSERT_K; k <= INSERT_K; k++) {
      const d = master.clone().applyAxisAngle(V(0, 1, 0), k * 0.2);
      const pos = C.clone().addScaledVector(d, distI * Math.cos(INSERT.tilt)).add(V(0, distI * Math.sin(INSERT.tilt), 0));
      let block = 0;
      for (const [p0, p1, r] of segs) {
        // any part of the segment near the sight line (pos→C) and well in front of the prop (a part at its edge is a
        // sliver, not a blocker)
        const ab = C.clone().sub(pos);
        for (let i = 0; i <= 10; i++) {
          const x = p0.clone().lerp(p1, i / 10);
          const tt = x.clone().sub(pos).dot(ab) / ab.lengthSq();
          if (tt <= 0 || (1 - tt) * ab.length() < 0.035) continue;
          const dd = pos.clone().addScaledVector(ab, tt).distanceTo(x);
          if (dd < r + 0.01) {
            block += 1 + (r + 0.01 - dd) * 10;
            break;
          }
        }
      }
      blocks.push(block);
      let behind = 0;
      {
        // (the camera's axes, and the prop's outline as seen from it at C's distance: its half-width either side and its
        // box from bottom to top)
        const L = C.distanceTo(pos);
        const fw = C.clone().sub(pos).divideScalar(L);
        const rt = fw.clone().cross(UP_V).normalize();
        const up = rt.clone().cross(fw);
        const y0 = bx.min.y - cy - INSERT_BEHIND.pad, y1 = bx.max.y - cy + INSERT_BEHIND.pad;
        for (const [p0, p1] of backs)
          for (let i = 0; i <= 10; i++) {
            const x = p0.clone().lerp(p1, i / 10).sub(pos);
            const z = x.dot(fw);
            if (z <= L || z - L > INSERT_BEHIND.reach) continue;
            const sx = (x.dot(rt) * L) / z, sy = (x.dot(up) * L) / z;
            if (Math.abs(sx) < propR + INSERT_BEHIND.pad && sy > y0 && sy < y1) {
              behind++;
              break;
            }
          }
      }
      // (about 50° round from the open side: the fingers at the glass's edge, a sliver, the glass clear)
      const cost = (block + 0.6 * (extraBlocks?.[k + INSERT_K] ?? 0)) * 5 + 0.2 * Math.abs(k * 0.2) + (away ? 1.6 * Math.abs(d.dot(away) - INSERT.openSide) : 0) + (camClear(pos, C) ? 0 : 50);
      if (DEBUG_CAM && !blocksOnly) console.warn(`[toy-insert] ${f.t.toFixed(2)} ang ${(k * 0.2).toFixed(1)} block ${block.toFixed(2)} landing ${(extraBlocks?.[k + INSERT_K] ?? 0).toFixed(2)} behind ${behind} clear ${camClear(pos, C)} cost ${cost.toFixed(2)}`);
      tried.push({ k, d, cost, behind });
      if (cost < bestC) {
        bestC = cost;
        dirH = d;
        bestAng = k * 0.2;
      }
    }
    // (a hand seen through the prop from behind: the nearest angle round from the pick whose view is clear of it, at a
    // cost no more than INSERT_BEHIND.slack over the pick's: INSERT_BEHIND)
    const pick = tried.find((x) => x.k * 0.2 === bestAng);
    if (pick && pick.behind > 0) {
      const ok = tried.filter((x) => x.behind === 0 && x.cost <= bestC + INSERT_BEHIND.slack).sort((x, y) => Math.abs(x.k - pick.k) - Math.abs(y.k - pick.k) || x.cost - y.cost)[0];
      if (ok) {
        dirH = ok.d;
        bestAng = ok.k * 0.2;
      }
    }
    const pos = C.clone().addScaledVector(dirH, dist * Math.cos(INSERT.tilt)).addScaledVector(V(0, 1, 0), dist * Math.sin(INSERT.tilt));
    pos.x += Math.sin(f.t * 0.37) * 0.004;
    pos.y += Math.sin(f.t * 0.29 + 0.7) * 0.003;
    if (blocksOnly) return { pos, target: C, fov, focus: 0, blocks };
    return { pos, target: C, fov, focus: pos.distanceTo(C), ang: bestAng };
  }

  /** an insert on a thing fixed in the set: square-on to its face, whole with a margin, a slow push in */
  private fixedInsertCam(name: string, f: StageFrame, base: CamPose, P: boolean): CamPose {
    const fx = FIXED_INSERTS[name];
    const C = V(...fx.pos);
    const n = V(...fx.normal).normalize();
    const fov = P ? FIXED_INSERT.fovPort : FIXED_INSERT.fovLand;
    const aspect = P ? 9 / 16 : 16 / 9;
    // the frame's height that holds the face whole: by its height, or by its width across the frame's width
    const Vh = Math.max(fx.h, fx.w / aspect) * FIXED_INSERT.margin;
    const push = f.shot.push * smooth01(f.shot.u);
    const dist = (Vh / 2 / Math.tan((fov * Math.PI) / 360)) * (1 - INSERT.push * push);
    // a touch round toward the master's side, a touch above
    const toMaster = base.pos.clone().sub(C).setY(0).normalize();
    const side = Math.sign(V(-n.z, 0, n.x).dot(toMaster)) || 1;
    const dir = n.clone().applyAxisAngle(V(0, 1, 0), side * FIXED_INSERT.swing);
    const pos = C.clone().addScaledVector(dir, dist * Math.cos(FIXED_INSERT.tilt)).add(V(0, dist * Math.sin(FIXED_INSERT.tilt), 0));
    pos.x += Math.sin(f.t * 0.37) * 0.003;
    pos.y += Math.sin(f.t * 0.29 + 0.7) * 0.002;
    return { pos, target: C, fov, focus: pos.distanceTo(C) };
  }

  private plans = new Map<string, ShotPlan>();
  /**
   * the shot's searched parameters, from the cast posed at a few times across the shot (a pure function of
   * the shot: every render worker gets the same answer wherever it starts)
   */
  /** a plan's camera at one of its samples (as shotCam frames it) */
  private plannedCam(pl: ShotPlan, sm: PlanSample, base: CamPose, P: boolean, aspect: number): CamPose {
    if (pl.ots && sm.b) return otsPose(sm.a, pl.asOts && sm.ob ? sm.ob : sm.b, base.pos, P, pl.ots.D, pl.ots.th, pl.ots.hk, sm.shot, pl.ots.fov, pl.ots.third);
    if (pl.adj) return adjustCam(sm.cam, sm.a, swingAt(pl.adj, sm.t), pl.adj.k, pl.adj.dy, pl.adj.lead ?? 1, sm.b, aspect, pl.adj.z ?? 1, sm.crown);
    return sm.cam;
  }
  /** inside shotPlan: a held page counts as the released plans counted it (in hand or not, PAGE_EASE aside) */
  private planning = false;
  private shotPlan(f: StageFrame, ctx: PerformCtx, cams: Record<string, CamPose>, P: boolean, aspect: number): ShotPlan {
    const plan = this.shotPlan0(f, ctx, cams, P, aspect);
    // (the step back onto a longer lens, once per shot: R3_PULL)
    // (not from inside a plan's own sampling: the first call from a frame works it out)
    if (plan.pull === undefined && !this.planning) {
      plan.pull = 1;
      if (!R3_PULL.off && !P && !FORCE_CAM && !FREE_CAM) {
        this.planning = true;
        try {
          this.shotPull(f, cams, P, aspect, plan);
        } finally {
          this.planning = false;
        }
      }
    }
    // (r3:light3: an over-the-shoulder whose longer lens cuts the foreground head in half keeps the plan's: R3_FRAME.otsCut)
    if (plan.otsOwn === undefined && !this.planning) {
      plan.otsOwn = false;
      if (!R3_FRAME.off && R3_FRAME.otsCut.on && !FORCE_CAM && !FREE_CAM && f.shot.subject && f.shot.other && playedKind(f.shot.kind, plan) === 'ots') {
        this.planning = true;
        try {
          const sh = f.shot, C = R3_FRAME.otsCut;
          const pctx = this.cheatCtx(frameAtT(f, sh.t0), cams, P, aspect, true).ctx;
          const base = plan.base ?? this.chooseWide(f, cams, P, aspect);
          const t1 = Math.min(sh.t1, sh.t0 + 12);
          let n = 0, cutR = 0, cutO = 0;
          for (const k of R3_PULL.checks) {
            const fs = frameAtT(f, sh.t0 + (t1 - sh.t0) * k);
            const holds = this.perf.pose(fs, pctx);
            const hn = this.headsNow();
            const b = hn[sh.other!];
            if (!b || !hn[sh.subject!]) continue;
            // (the share of the other's head, across, that is inside the frame)
            const share = (own: boolean) => headInFrame(this.shotCam(fs, hn, base, P, aspect, { ...plan, otsOwn: own }, holds), b, aspect, C.r);
            const sR = share(false), sO = share(true);
            n++;
            if (sR > C.out && sR < C.whole) cutR++;
            if (sO > C.out && sO < C.whole) cutO++;
            if (DEBUG_CAM) console.warn(`[toy-ots-cut] ${sh.subject} ${sh.t0.toFixed(2)} sample ${fs.t.toFixed(2)} the other's head in frame: the round's lens ${sR.toFixed(2)}, the plan's ${sO.toFixed(2)}`);
          }
          if (n && cutR / n >= C.most && cutO / n <= cutR / n - C.gain) plan.otsOwn = true;
          if (DEBUG_CAM) console.warn(`[toy-ots-cut] ${sh.subject} ${sh.t0.toFixed(2)} cut at ${cutR}/${n} on the round's lens, ${cutO}/${n} on the plan's: ${plan.otsOwn ? "the plan's lens" : "the round's lens"}`);
        } finally {
          this.planning = false;
        }
      }
    }
    // (look-dev: `&toyadjset=t0:ang:k:dy[:lift][;…]` sets the adj of the shot starting at t0, pinned or searched, for a hand
    // re-pin in its read-back; a value given as NaN keeps the plan's own)
    const o = ADJ_SET?.find((x) => Math.abs(x[0] - f.shot.t0) < 0.05);
    if (o && !plan.adjSet) {
      const a0 = plan.adj ?? { ang: 0, k: 1, dy: 0, lead: 1, z: 1 };
      const v = (i: number, d: number) => (o.length > i && !Number.isNaN(o[i]) ? o[i] : d);
      plan.adj = { ...a0, ang: v(1, a0.ang), k: v(2, a0.k), dy: v(3, a0.dy), lift: v(4, a0.lift ?? 0), keys: Number.isNaN(o[1]) ? a0.keys : undefined };
      plan.adjSet = true;
    }
    return plan;
  }
  /**
   * R3_PULL, once per shot, from poses sampled across it: the rise toward an upturned face (plan.rise), a reader's wider
   * lens (plan.wide), then the furthest step back that stays clear at every sample (plan.pull; 1: none)
   */
  private shotPull(f: StageFrame, cams: Record<string, CamPose>, P: boolean, aspect: number, plan: ShotPlan) {
    const sh = f.shot;
    const kind = playedKind(sh.kind, plan);
    const want = R3_PULL.lens[kind];
    if (!want || !sh.subject) return;
    const sc = this.chars.get(sh.subject);
    if (!sc) return;
    const pctx = this.cheatCtx(frameAtT(f, sh.t0), cams, P, aspect, true).ctx;
    const base = plan.base ?? this.chooseWide(f, cams, P, aspect);
    const t1 = Math.min(sh.t1, sh.t0 + 12);
    const times = R3_PULL.checks.map((k) => sh.t0 + (t1 - sh.t0) * k);
    // (each sample posed afresh: the camera reads the posed eyes and crown)
    const at = (ts: number, pl: ShotPlan) => {
      const fs = frameAtT(f, ts);
      const holds = this.perf.pose(fs, pctx);
      const hn = this.headsNow();
      const a = this.standIn(sh, hn, ts)[sh.subject!] as THREE.Vector3 | undefined;
      return a ? { fs, holds, a, cam: this.shotCam(fs, hn, base, P, aspect, pl, holds) } : null;
    };
    const clear = (c: CamPose) => {
      // (r3:light3: inside the room by its own test: the nets leave a camera whose aim is by a wall where it is)
      if (R3_PULL.safe && !r3Inside(c)) return false;
      const t = { ...c, pos: c.pos.clone(), target: c.target.clone() };
      keepInRoom(t);
      keepOutOfSolids(t);
      return t.pos.distanceTo(c.pos) < 1e-4;
    };
    const body = () => this.bodyOf(sh.other);
    // 1. the rise: the face's pitch over the line to the lens, the samples' mean
    let need = 0, n = 0, level = 0, readsN = 0;
    for (const ts of times) {
      const s0 = at(ts, { ...plan, pull: 1, rise: 0, wide: 1 });
      if (!s0) continue;
      const eye = sc.eyeWorld();
      level += eye.y - s0.cam.pos.y;
      if (this.pageWeight(sh.subject, ts, true) >= 0.5) readsN++;
      const fwd = V(0, 0, 1).applyQuaternion(sc.headQuat());
      const pitch = Math.asin(Math.max(-1, Math.min(1, fwd.y)));
      const dh = Math.hypot(s0.cam.pos.x - eye.x, s0.cam.pos.z - eye.z);
      need += Math.max(0, dh * Math.tan(Math.max(0, pitch - R3_PULL.rise.allow)) - (s0.cam.pos.y - eye.y));
      n++;
    }
    let rise = n ? Math.min(R3_PULL.rise.max, need / n) : 0;
    if (rise < R3_PULL.rise.least) rise = 0;
    // (a reader's medium is shot from the reader's eye level, the reference's: R3_PULL.read.level)
    const reader = n > 0 && readsN * 2 >= n;
    if (reader && R3_PULL.read.level) rise = Math.max(-R3_PULL.read.drop, Math.min(R3_PULL.rise.max, level / n + R3_PULL.read.over));
    // 2. with it: that it stays clear, the reader's wider lens, and what each sample needs for the pull
    let wide = 1;
    if (rise !== 0)
      for (const st of [...R3_PULL.steps, 0]) {
        const r = rise * st;
        let all = true;
        for (const ts of times) {
          const s1 = at(ts, { ...plan, pull: 1, rise: r, wide: 1 });
          const bo = body();
          if (s1 && r !== 0 && (!clear(s1.cam) || (bo && bodyGap(s1.cam.pos, bo) < R3_PULL.gap))) all = false;
        }
        // (r3:light3: no step of it clear: no rise (it kept the whole rise))
        if (all || (R3_PULL.safe && st === 0)) {
          rise = r;
          break;
        }
      }
    // (what the hands ask of the lens, seen from `m` times as far: from the crown at the top's margin to the lower hand;
    // the nearer the lens, the lower the hands loom, and the frame then tilts to hold both: r3Frame)
    const wideFor = (m: number) => {
      let w = 0, reads = 0, cnt = 0;
      for (const ts of times) {
        const s1 = at(ts, { ...plan, pull: 1, rise, wide: 1, swing: 0 });
        if (!s1) continue;
        cnt++;
        if (this.pageWeight(sh.subject!, ts, true) < 0.5) continue;
        reads++;
        const c = m > 1 ? pullBack(s1.cam, s1.a, m) : s1.cam;
        const hL = new THREE.Vector3().setFromMatrixPosition(sc.handWorld('L')), hR = new THREE.Vector3().setFromMatrixPosition(sc.handWorld('R'));
        const vh = Math.max(eyeV(c, hL, aspect), eyeV(c, hR, aspect));
        const vc = eyeV(c, sc.crownWorld(), aspect);
        w += Math.max(1, (vh - vc) / Math.max(0.1, R3_PULL.read.hand - R3_FRAME.head.land));
      }
      return reads > 0 && reads * 2 >= cnt ? Math.min(R3_PULL.read.max, w / reads) : 1;
    };
    const needWide = reader ? wideFor(1) : 1;
    // (a reader's medium may take in a little of the other as a soft edge: R3_PULL.read.other, .props)
    let soft = false, swingOk = true;
    // 3. the step back, straight or after a swing round the subject away from the other
    const search = (wd: number, clean = false) => {
      let best = { pull: 1, swing: 0, fov: 0 };
      let sgn = 0;
      // (a reader's medium that is not clean stays on the plan's side: swung, its wider lens took in more of the other)
      for (const sw of clean ? R3_PULL.read.swings : swingOk ? R3_PULL.swings : [0]) {
        let pull = R3_PULL.max, fov = 0, seen = 0, cnt = 0;
        for (const ts of times) {
          const s2 = at(ts, { ...plan, pull: 1, rise, wide: wd, swing: 0 });
          if (!s2) continue;
          const { a, cam: c0, fs, holds } = s2;
          fov = c0.fov;
          const mWant = Math.min(pull, Math.tan((c0.fov * Math.PI) / 360) / Math.tan((want * Math.PI) / 360));
          if (!(mWant > 1.02)) {
            pull = 1;
            break;
          }
          const bo = body();
          const ob = sh.other ? this.headsNow()[sh.other] : undefined;
          // (the swing's side, held for the shot: the one that takes the lens further from the other)
          if (sw > 0 && !sgn) sgn = ob && swingAbout(c0, a, sw).pos.distanceTo(ob) < swingAbout(c0, a, -sw).pos.distanceTo(ob) ? -1 : 1;
          const cS = sw > 0 ? swingAbout(c0, a, sgn * sw) : c0;
          cnt++;
          if (profileOf(cS, a, V(0, 0, 1).applyQuaternion(sc.headQuat()).setY(0).normalize()) <= R3_PULL.face) seen++;
          const blockers = this.heldBlockers(holds, fs);
          const cover = this.coverPoints(ts);
          const share0 = bo ? otherRayShare(c0, bo, a, aspect) : 0, near0 = setNear(c0, aspect), intr0 = intrusion(c0, blockers, aspect), cov0 = faceCover(c0, a, cover), clut0 = fgClutter(c0, aspect, a);
          let why = '';
          const sight0 = R3_PULL.safe ? sightBlocked(c0.pos, a) : 0;
          const head0 = R3_PULL.safe && ob ? headInFrame(c0, ob, aspect, R3_PULL.head.r) : 0;
          const ok = (c: CamPose) => {
            why = 'set';
            if (!clear(c)) return false;
            why = 'sight';
            if (R3_PULL.safe && sightBlocked(c.pos, a) > sight0 + 1e-3) return false;
            why = 'head';
            if (R3_PULL.safe && ob && headInFrame(c, ob, aspect, R3_PULL.head.r) > Math.max(head0 + R3_PULL.head.more, R3_PULL.head.least)) return false;
            why = 'body';
            if (bo && bodyGap(c.pos, bo) < R3_PULL.gap) return false;
            why = 'other';
            if (bo && otherRayShare(c, bo, a, aspect) > (clean ? R3_PULL.read.clean : share0 + 0.005 + (soft ? R3_PULL.read.other : 0))) return false;
            why = 'near';
            if (setNear(c, aspect) > Math.max(SET_NEAR.ok, near0)) return false;
            why = 'props';
            if (intrusion(c, blockers, aspect) > (clean ? 1e-3 : intr0 + 1e-3 + (soft ? R3_PULL.read.props : 0))) return false;
            why = 'cover';
            if (faceCover(c, a, cover) > cov0 + 1e-3) return false;
            why = 'coats';
            return fgClutter(c, aspect, a) <= clut0 + 1e-3;
          };
          // (a clean medium: no step is clean, no camera)
          let m = clean ? 0 : 1;
          const whys: string[] = [];
          for (const st of R3_PULL.steps) {
            const mm = 1 + (mWant - 1) * st;
            if (ok(pullBack(cS, a, mm))) {
              m = mm;
              break;
            }
            whys.push(why);
          }
          pull = Math.min(pull, m);
          if (DEBUG_CAM) console.warn(`[toy-pull] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} ${clean ? 'clean ' : ''}wide ${wd.toFixed(2)} swing ${(sgn * sw).toFixed(2)} sample ${ts.toFixed(2)} fov ${c0.fov.toFixed(1)} want ${mWant.toFixed(2)} clear ${m.toFixed(2)}${whys.length ? ' stopped by ' + whys.join(',') : ''} cam ${c0.pos.toArray().map((x) => x.toFixed(2))}`);
          if (pull <= 1.02) {
            pull = clean ? 0 : 1;
            break;
          }
        }
        if (clean && pull <= 1.02) continue;
        // (a swung camera must still see the face at most samples)
        if (sw > 0 && seen * 2 < cnt) continue;
        if (pull > best.pull + (sw > 0 ? R3_PULL.gain : 0)) best = { pull, swing: sgn * sw, fov };
        else if (!best.fov) best.fov = fov;
        if (best.pull >= R3_PULL.max - 1e-6) break;
      }
      return best;
    };
    let got = { pull: 1, swing: 0, fov: 0 };
    const lensOf = (g: typeof got) => (Math.atan(Math.tan((g.fov * Math.PI) / 360) / g.pull) * 360) / Math.PI;
    let done = false;
    if (needWide > 1.02) {
      // (a reader's medium: the furthest step back, of R3_PULL.read.backs, that stays clear on the lens the crown and the
      // hands ask for from there; stepped back, the hands loom less and the lens is longer)
      soft = true;
      for (const m of R3_PULL.read.backs) {
        const wd = wideFor(m);
        const g = search(wd);
        if (g.pull >= m - 0.02) {
          got = g;
          wide = wd;
          done = true;
          break;
        }
      }
      // (none: the plan's own distance on the wider lens, unswung (swung, the wider lens took in more of the other), as
      // far as the lens is read.lens or under)
      soft = false;
      swingOk = false;
      if (!done)
        for (const wd of [...R3_PULL.read.tries.map((k) => 1 + (needWide - 1) * k), 1]) {
          wide = wd;
          got = search(wd);
          if (wd === 1 || lensOf(got) <= R3_PULL.read.lens) break;
        }
    } else got = search(1);
    let pull = got.pull;
    let swing = got.swing;
    // 4. r3:light3: the moved camera across the whole shot: in the room, clear of the solids, its line to the head no
    // more blocked than the plan's own; else the largest step that is, else the plan's own camera (R3_PULL.wall)
    if (R3_PULL.safe && (pull > 1 || swing || rise)) {
      const vt = [...times];
      for (let ts = sh.t0; ts < sh.t1; ts += R3_PULL.every) vt.push(ts);
      vt.push((sh.t0 + sh.t1) / 2, sh.t0 + (sh.t1 - sh.t0) * 0.995);
      const vts = [...new Set(vt.map((x) => +x.toFixed(2)))].sort((x, y) => x - y);
      const base0 = new Map<number, number>(), head0 = new Map<number, number>();
      const otherHead = () => (sh.other ? this.headsNow()[sh.other] : undefined);
      for (const ts of vts) {
        const s0 = at(ts, { ...plan, pull: 1, rise: 0, wide, swing: 0 });
        if (!s0) continue;
        base0.set(ts, sightBlocked(s0.cam.pos, s0.a));
        const ob = otherHead();
        head0.set(ts, ob ? headInFrame(s0.cam, ob, aspect, R3_PULL.head.r) : 0);
      }
      let bad = '';
      const fits = (pl: number, sw: number, ri: number) => {
        for (const ts of vts) {
          const s1 = at(ts, { ...plan, pull: pl, rise: ri, wide, swing: sw });
          if (!s1) continue;
          const ob = otherHead();
          if (!r3Inside(s1.cam) || sightBlocked(s1.cam.pos, s1.a) > (base0.get(ts) ?? 0) + 1e-3 || (ob && headInFrame(s1.cam, ob, aspect, R3_PULL.head.r) > Math.max((head0.get(ts) ?? 0) + R3_PULL.head.more, R3_PULL.head.least))) {
            bad = `${ts.toFixed(2)} at ${s1.cam.pos.toArray().map((x) => x.toFixed(2))}`;
            return false;
          }
        }
        return true;
      };
      const tries: [number, number, number][] = [[pull, swing, rise]];
      for (const st of R3_PULL.steps.slice(1)) if ((pull - 1) * st > 0.05) tries.push([1 + (pull - 1) * st, swing, rise]);
      if (rise) tries.push([1, 0, rise]);
      let kept = false;
      for (const [pl, sw, ri] of tries) {
        if (fits(pl, sw, ri)) {
          pull = pl;
          swing = sw;
          rise = ri;
          kept = true;
          break;
        }
        if (DEBUG_CAM) console.warn(`[toy-pull] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} pull ${pl.toFixed(2)} swing ${sw.toFixed(2)} rise ${ri.toFixed(3)} leaves the room, loses the head or brings the other's in at ${bad}`);
      }
      if (!kept) {
        pull = 1;
        swing = 0;
        rise = 0;
      }
    }
    if (DEBUG_CAM) console.warn(`[toy-pull] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} rise ${rise.toFixed(3)} wide ${wide.toFixed(2)} swing ${swing.toFixed(2)} pull ${pull.toFixed(2)}`);
    plan.swing = swing;
    plan.rise = rise;
    plan.wide = wide;
    plan.pull = pull;
  }
  private shotPlan0(f: StageFrame, ctx: PerformCtx, cams: Record<string, CamPose>, P: boolean, aspect: number): ShotPlan {
    if (this.planning) return this.shotPlanIn(f, ctx, cams, P, aspect);
    this.planning = true;
    try {
      return this.shotPlanIn(f, ctx, cams, P, aspect);
    } finally {
      this.planning = false;
    }
  }
  private shotPlanIn(f: StageFrame, ctx: PerformCtx, cams: Record<string, CamPose>, P: boolean, aspect: number): ShotPlan {
    const sh = f.shot;
    const key = `${sh.t0}|${P}|${aspect.toFixed(3)}`;
    const hit = this.plans.get(key);
    if (hit) return hit;
    const plan: ShotPlan = {};
    this.plans.set(key, plan);
    const kind = sh.kind;
    // (a released film's shot plays the plan it was rendered with: look-approved.ts)
    const asp = P ? 'port' : 'land';
    const pin = FORCE_CAM ? undefined : pinnedPlan(this.scene, sh, asp);
    const ap = pin?.e;
    if (pin && ap) {
      const q = ap.plan;
      if (q.ots) plan.ots = { ...q.ots };
      if (q.asSingle) plan.asSingle = true;
      if (q.asOts) plan.asOts = true;
      if (q.twoAs) plan.twoAs = true;
      if (q.insertAng !== undefined) plan.insertAng = q.insertAng;
      if (q.adj) plan.adj = { ...q.adj, keys: q.adj.keys?.map((k) => ({ t: pin.t0 + k.dt, ang: k.ang })) };
      // (the side of the line it was released on: SIDE_LOCK, in the films released since c3a89a84)
      if (q.sideAt) plan.sideAt = V(q.sideAt.x, q.sideAt.y, q.sideAt.z);
      if (q.otsHold) plan.otsHold = V(q.otsHold.x, q.otsHold.y, q.otsHold.z);
      plan.approved = true;
      if (q.base) plan.base = { pos: V(q.base.pos[0], q.base.pos[1], q.base.pos[2]), target: V(q.base.target[0], q.base.target[1], q.base.target[2]), fov: q.base.fov, focus: Math.hypot(q.base.pos[0] - q.base.target[0], q.base.pos[1] - q.base.target[1], q.base.pos[2] - q.base.target[2]) };
      if (DEBUG_CAM) console.warn(`[toy-plan] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} ${JSON.stringify(plan)} approved`);
      return plan;
    }
    // (a shot resumed after a reaction cut plays its first part's plan, held where that part ended: RESUME_CUT)
    const r = FORCE_CAM ? null : this.resumeOf(sh);
    if (r) {
      const pa = this.shotPlanIn({ ...frameAtT(f, r.t0), shot: { ...r, u: 0 } }, ctx, cams, P, aspect);
      Object.assign(plan, pa);
      if (pa.ots) plan.ots = { ...pa.ots };
      if (pa.adj) plan.adj = { ...pa.adj, ang: swingAt(pa.adj, r.t1), keys: undefined };
      if (pa.sideAt) plan.sideAt = pa.sideAt.clone();
      if (pa.otsHold) plan.otsHold = pa.otsHold.clone();
      if (DEBUG_CAM) console.warn(`[toy-plan] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} resumes ${r.t0.toFixed(2)} ${JSON.stringify(plan)}`);
      return plan;
    }
    // (the cast is posed for the plan's samples with the eye-line cheat of the shot's first frame, on the marks' heads:
    // the same plan whichever frame of the shot a render worker meets first, and the plan the released films were
    // rendered with when their workers met the shot at its start)
    void ctx;
    const pctx = this.cheatCtx(frameAtT(f, sh.t0), cams, P, aspect, true).ctx;
    if (!FORCE_CAM && kind === 'insert') {
      // the insert's angle, from the pose at the shot's middle (pure: the same for every render worker)
      // (and at its start: a hand setting the prop down must not sweep through the lens)
      const tm = sh.t0 + (Math.min(sh.t1, sh.t0 + 8) - sh.t0) * 0.5;
      const base = this.chooseWide(f, cams, P, aspect);
      // (the landing: sampled through its first second, a hand setting the prop down and leaving)
      let blockA: number[] | undefined;
      for (const dt of [0.02, 0.2, 0.4, 0.6, 0.85]) {
        const fsA = frameAtT(f, Math.min(sh.t1, sh.t0 + dt));
        const b = this.insertCam(fsA, base, P, this.perf.pose(fsA, pctx), undefined, true, true)?.blocks;
        if (b) blockA = blockA ? blockA.map((x, i) => x + b[i]) : b;
      }
      const fs = frameAtT(f, tm);
      const holds = this.perf.pose(fs, pctx);
      const r = this.insertCam(fs, base, P, holds, undefined, true, false, blockA);
      plan.insertAng = INSERT_ANG_Q !== null ? Number(INSERT_ANG_Q) : (r?.ang ?? 0);
      return plan;
    }
    // a portrait two-shot that can't hold both faces side by side (the frame is narrow) stacks them in depth, an
    // over-the-shoulder on its subject, or plays as a single on them (08's two-shots lost one or both faces)
    if (!FORCE_CAM && P && kind === 'two' && sh.subject && sh.other) {
      const base2 = this.chooseWide(f, cams, P, aspect);
      let fits = true;
      for (const k of [0.15, 0.5, 0.85]) {
        const ts = sh.t0 + (Math.min(sh.t1, sh.t0 + 12) - sh.t0) * k;
        const fs = frameAtT(f, ts);
        this.perf.pose(fs, pctx);
        const heads = this.headsNow();
        const cam = camOf(frameShot(fs.shot, heads, { wide: base2, portrait: P, scale: HEAD, t: ts }), aspect);
        for (const id of [sh.subject, sh.other]) {
          const h = heads[id];
          if (!h) continue;
          const v = h.clone().project(cam);
          if (v.z > 1 || Math.abs(v.x) > TWO_FIT.x || v.y > TWO_FIT.top || v.y < -TWO_FIT.bottom) fits = false;
        }
      }
      if (fits) return plan;
      plan.twoAs = true;
    }
    const kindP = plan.twoAs ? 'ots' : kind;
    if (FORCE_CAM || !(kindP === 'ots' || kindP === 'close' || kindP === 'single') || !sh.subject) return plan;
    // (singles and closes are planned even with nothing to clear: they must still see the face)
    const base0 = this.chooseWide(f, cams, P, aspect);
    const planFrom = (base: CamPose, single = false) => {
      const pl: ShotPlan = { ...plan };
      const t1 = Math.min(sh.t1, sh.t0 + 12);
      const sampleAt = (ks: number[], subjectKind: string = kindP) => {
        const out: PlanSample[] = [];
        for (const k of ks) {
          const ts = sh.t0 + (t1 - sh.t0) * k;
          const fs = frameAtT(f, ts);
          const holds = this.perf.pose(fs, pctx);
          const hn = this.headsNow();
          const heads = subjectKind === 'ots' ? hn : this.standIn(sh, hn, ts);
          const a = heads[sh.subject!];
          const b = sh.other ? heads[sh.other] : undefined;
          if (!a) continue;
          const shot = subjectKind === fs.shot.kind ? fs.shot : ({ ...fs.shot, kind: subjectKind } as typeof fs.shot);
          let cam = frameShot(shot, heads, { wide: base, portrait: P, scale: HEAD, t: ts });
          if (P && subjectKind !== 'ots') cam = this.portraitSingle({ ...fs, shot }, cam) ?? cam;
          const face = V(0, 0, 1).applyQuaternion(this.chars.get(sh.subject!)!.headQuat()).setY(0).normalize();
          const crown = this.chars.get(sh.subject!)!.crownWorld();
          const own = this.ownHeld(holds, fs);
          out.push({ t: ts, shot: fs.shot, a, b, face, crown, cam, blockers: this.heldBlockers(holds, fs), body: this.bodyOf(sh.other), ob: sh.other ? hn[sh.other] : undefined, cover: this.coverPoints(ts), leaf: leafAt(this.scene, ts), skull: this.skullOf(sh.subject!), ...(own.length ? { held: own, facePts: this.facePoints(sh.subject!) } : {}) });
        }
        return out;
      };
      const samples = sampleAt([0.12, 0.4, 0.68, 0.94]);
      if (!samples.length) return { pl, samples };
      // a single tightened to frame out what the other holds must keep it out between the samples too (a box set
      // down moves a long way in a second): the moments in between, checked only for that
      const checksFor = (k: 'single' | 'close') => (samples.some((sm) => sm.blockers.length) ? sampleAt(TIGHT_CHECKS, k) : []);
      // (an over-the-shoulder needs its shoulder: a partner off stage at the shot's middle, gone out the door, makes it a
      // single on the subject: 10's 43.48 was an over-the-shoulder on Okafor after he'd left)
      const mid = samples[Math.floor(samples.length / 2)];
      // (and one on someone out on the landing, seen in through the open door, plays as a single: over the shoulder of
      // whoever holds the door their head fills the frame's side, the leaf the other: 10's Okafor)
      // (`single`: a scripted OTS planned as a single, on the face side of the line: SIDE_LOCK)
      const partner = !single && !!mid.b && !(mid.leaf && mid.a.x > DOOR.wallX);
      if (kindP === 'ots') {
        const ots = partner ? bestOts(samples, base.pos, P, aspect) : { clear: false, fgOut: false, err: Infinity, D: 0, th: 0, hk: 0 };
        // an over-the-shoulder with no clear place to stand (the other actor against the counter or the wall), or
        // none that frames well (the subject far across the room from the other's shoulder), plays as a single on
        // the subject instead, planned like one
        if (ots.clear && !ots.fgOut && ots.err <= (P ? OTS_MAX_ERR.port : OTS_MAX_ERR.land)) pl.ots = ots;
        else {
          for (const sm of samples) {
            const fs = frameAtT(f, sm.t);
            this.perf.pose(fs, pctx);
            const hs = this.standIn(fs.shot, this.headsNow(), sm.t);
            if (fs.shot.other) sm.b = hs[fs.shot.other];
            let cam = frameShot({ ...fs.shot, kind: 'single' }, hs, { wide: base, portrait: P, scale: HEAD, t: sm.t });
            if (P) cam = this.portraitSingle({ ...fs, shot: { ...fs.shot, kind: 'single' } }, cam) ?? cam;
            sm.cam = cam;
          }
          pl.asSingle = true;
          pl.adj = bestAdjust(samples, base.pos, aspect, false, checksFor('single'));
        }
      } else pl.adj = bestAdjust(samples, base.pos, aspect, kindP === 'close', checksFor(kindP === 'close' ? 'close' : 'single'));
      return { pl, samples };
    };
    let { pl, samples } = planFrom(base0);
    // the coats crowding the frame (a talk through the front door, covered from the room's front where they hang): the
    // other side of the line instead, framed from the master mirrored across it, if it clears them (FG_SIDE)
    const clutter = (r: { pl: ShotPlan; samples: PlanSample[] }, base: CamPose) =>
      r.samples.length ? r.samples.reduce((acc, sm) => { const c = this.plannedCam(r.pl, sm, base, P, aspect); return acc + fgClutter(c, aspect, sm.a) + leafCover(c, sm.a, sm.leaf) + leafFrame(c, aspect, sm.leaf); }, 0) / r.samples.length : 0;
    const c0 = clutter({ pl, samples }, base0);
    if (c0 > FG_SIDE.retry && samples.length && samples[0].b) {
      const mid = samples[Math.floor(samples.length / 2)];
      const mb = mirrorAcross(base0, mid.a, mid.b!);
      const r = planFrom(mb);
      const c1 = clutter(r, mb);
      // (and it must still see the face: past three-quarters the other side is no cure: 14's June at the counter, seen from behind)
      // (on the whole within FACE_MAX, and no moment past it by more than FG_SIDE.turn: a head turning to the letter)
      const profs = r.samples.map((sm) => profileOf(this.plannedCam(r.pl, sm, mb, P, aspect), sm.a, sm.face));
      const p1 = profs.reduce((x, y) => x + y, 0) / Math.max(1, profs.length), pMax = Math.max(...profs);
      if (DEBUG_CAM) console.warn(`[toy-side] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} clutter ${c0.toFixed(3)} → mirrored ${c1.toFixed(3)} profile ${p1.toFixed(2)} max ${pMax.toFixed(2)}`);
      // (a frame the coats fill takes a face a little past three-quarters over it: 10's portrait two-shot at 14.9 s)
      const faceOk = FACE_MAX + (c0 >= FG_SIDE.full ? FG_SIDE.fullSlack : 0);
      if (c1 < c0 * FG_SIDE.better && p1 <= faceOk && pMax <= faceOk + FG_SIDE.turn) ({ pl, samples } = { pl: { ...r.pl, base: mb }, samples: r.samples });
    }
    // a single or close that can't clear the other actor (OTHER_OTS: their body on a fifth of the frame and never off
    // it) is framed over them on purpose, as an over-the-shoulder: 10's singles on Okafor at the front door, Felix
    // between the lens and him (his head and shoulder on 22-28% of the frame); the shot plays as one (shotCam)
    if ((kindP === 'single' || kindP === 'close') && pl.adj && samples.length && samples.every((sm) => sm.ob && sm.body)) {
      const base = pl.base ?? base0;
      const shares = samples.map((sm) => otherRayShare(this.plannedCam(pl, sm, base, P, aspect), sm.body!, sm.a, aspect));
      if (DEBUG_CAM) console.warn(`[toy-asots] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} other ${shares.map((x) => x.toFixed(2)).join(',')}`);
      if (Math.max(...shares) > OTHER_OTS.share && Math.min(...shares) > OTHER_OTS.hold) {
        // (the subject as big in the frame as the single had them)
        const size = samples.reduce((acc, sm) => { const c = this.plannedCam(pl, sm, base, P, aspect); return acc + headSize(c, sm.a); }, 0) / samples.length;
        const ots = bestAsOts(samples.map((sm) => ({ ...sm, b: sm.ob })), base.pos, P, aspect, size);
        if (DEBUG_CAM) console.warn(`[toy-asots] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} size ${size.toFixed(3)} ots ${JSON.stringify(ots)}`);
        if (ots.ok) pl = { ...pl, ots: { D: ots.D, th: ots.th, hk: ots.hk, fov: ots.fov, third: ots.third }, asOts: true };
      }
    }
    // one side of the line for the whole shot (SIDE_LOCK): the side the plan's samples are framed from. A master almost
    // on the line between the two (18's at 12.75 s, behind June looking at Felix) put the camera on one side or the
    // other as the heads moved a millimetre: a single swung 120° round Felix inside a frame at 13.23 s. Where the
    // samples disagree, both sides are planned and the one that sees the face better is held
    {
      const bs = pl.base ?? base0;
      const other = (sm: PlanSample) => (pl.asOts && sm.ob ? sm.ob : sm.b);
      const lineAt = (sm: PlanSample) => {
        const b = other(sm);
        if (!b) return null;
        const ab = b.clone().sub(sm.a).setY(0);
        const mid = sm.a.clone().add(b).multiplyScalar(0.5);
        const to = bs.pos.clone().sub(mid).setY(0);
        const n = V(-ab.z, 0, ab.x).normalize();
        return { mid, n, d: to.dot(n), sin: Math.abs(to.dot(n)) / Math.max(1e-6, to.length()) };
      };
      const ls = samples.map(lineAt);
      const sg = ls.map((l) => (l ? Math.sign(l.d) : 0));
      const ms = samples[Math.floor(samples.length / 2)];
      const lm = ms ? lineAt(ms) : null;
      const anchor = (sgn: number) => lm!.mid.clone().addScaledVector(lm!.n, sgn * SIDE_LOCK.far).setY(bs.pos.y);
      if (lm && sg.some((x) => x)) {
        const sum = sg.reduce((x, y) => x + y, 0);
        let s0 = sum !== 0 ? Math.sign(sum) : Math.sign(lm.d) || 1;
        // (samples on both sides: the master is on the line. Samples all on one side keep it, however near the line,
        // unless the shot is a single or close and the face is turned from the lens at most of them, the master within
        // SIDE_LOCK.near of the line: a single is there to see the face. 18's portrait single on Felix at the window at
        // 12.75 s saw the back of his head throughout. An OTS keeps its side)
        const mixed = sg.some((x) => x && x !== s0);
        const pk = playedKind(kind, pl);
        const most = (k: number) => k > samples.length / 2;
        const away =
          !mixed &&
          (pk === 'single' || pk === 'close') &&
          most(ls.filter((l) => l && l.sin < SIDE_LOCK.near).length) &&
          most(samples.filter((sm) => profileOf(this.plannedCam(pl, sm, bs, P, aspect), sm.a, sm.face) > SIDE_LOCK.away).length);
        // (a scripted OTS whose subject faces away at most samples, the master on the line, plays as a single on the face
        // side if a clear camera there sees the face: 14's portrait OTS on June at the fridge at 8.57 s, "Tea?", her back
        // to the lens where the landscape single saw her face)
        const awayOts =
          !mixed &&
          !away &&
          pk === 'ots' &&
          kindP === 'ots' &&
          most(ls.filter((l) => l && l.sin < SIDE_LOCK.near).length) &&
          most(samples.filter((sm) => profileOf(this.plannedCam(pl, sm, bs, P, aspect), sm.a, sm.face) > SIDE_LOCK.away).length);
        if ((mixed || away || awayOts) && !pl.asOts) {
          // (on the line: plan both sides, keep the one that sees the face better)
          const faceOf = (r: { pl: ShotPlan; samples: PlanSample[] }, b: CamPose) => {
            if (!r.samples.length) return Infinity;
            const cs = r.samples.map((sm) => this.plannedCam(r.pl, sm, b, P, aspect));
            const pr = r.samples.map((sm, i) => profileOf(cs[i], sm.a, sm.face));
            const near = cs.reduce((x, c) => x + setNear(c, aspect), 0) / cs.length;
            return pr.reduce((x, y) => x + y, 0) / pr.length + 2 * pr.filter((x) => x > FACE_MAX).length + SET_NEAR.side * Math.max(0, near - SET_NEAR.ok);
          };
          const tries = [s0, -s0].map((sgn) => {
            const b = { ...bs, pos: anchor(sgn) };
            const r = planFrom(b, awayOts && sgn !== s0);
            return { sgn, r, b, f: faceOf(r, b) };
          });
          // (the face side taken only where a clear camera there sees three-quarters of the face at most samples; else the
          // side the master is on)
          const seesAt = (t: (typeof tries)[number], lim: number) => t.r.samples.filter((sm) => profileOf(this.plannedCam(t.r.pl, sm, t.b, P, aspect), sm.a, sm.face) <= lim).length > t.r.samples.length / 2;
          // (or, for a scripted OTS, the face side's profile where the master's side sees only the back of the head:
          // 14's landscape stove shot, June at the hob 0.9-1.05 rad from the face side and 2.6 from the master's, "Tea?")
          const sees = (t: (typeof tries)[number]) => seesAt(t, FACE_MAX) || (kindP === 'ots' && seesAt(t, SIDE_LOCK.profile) && !seesAt(t === tries[0] ? tries[1] : tries[0], Math.PI / 2));
          const best = (away || awayOts) && !mixed ? (tries[1].f < tries[0].f && sees(tries[1]) ? tries[1] : tries[0]) : tries[1].f < tries[0].f ? tries[1] : tries[0];
          if (DEBUG_CAM) console.warn(`[toy-side-lock] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} ${mixed ? 'on the line' : awayOts ? 'OTS facing away' : 'face away'} (samples ${sg.join(',')}, sin ${ls.map((l) => l?.sin.toFixed(2)).join(',')} off it): side ${tries[0].sgn} face ${tries[0].f.toFixed(2)}, side ${tries[1].sgn} face ${tries[1].f.toFixed(2)} → ${best.sgn}`);
          s0 = best.sgn;
          pl = { ...best.r.pl, ...(pl.base ? { base: pl.base } : {}) };
          samples = best.r.samples;
        }
        pl = { ...pl, sideAt: anchor(s0) };
      }
    }
    // an OTS whose pair turns round each other (one walks past the other) swung its camera round with them: 14's on June
    // walking from the stove to the table past Felix at 13.4-14.3 s, 3 m in a second. Past OTS_HOLD.turn over the shot
    // the camera stands where the shot's middle puts it and pans with the subject
    if (pl.ots && !pl.asOts && samples.length > 1 && samples.every((sm) => sm.b)) {
      const dirs = samples.map((sm) => sm.b!.clone().sub(sm.a).setY(0).normalize());
      let turn = 0;
      for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) turn = Math.max(turn, dirs[i].angleTo(dirs[j]));
      if (turn > OTS_HOLD.turn) {
        const ms = samples[Math.floor(samples.length / 2)];
        const bs = pl.sideAt ? { ...(pl.base ?? base0), pos: pl.sideAt } : (pl.base ?? base0);
        pl = { ...pl, otsHold: otsPose(ms.a, ms.b!, bs.pos, P, pl.ots.D, pl.ots.th, pl.ots.hk, { push: 0, u: 0 }, pl.ots.fov, pl.ots.third).pos };
        if (DEBUG_CAM) console.warn(`[toy-ots-hold] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} the pair turns ${turn.toFixed(2)} rad: held at ${pl.otsHold!.toArray().map((x) => x.toFixed(2))}`);
      }
    }
    Object.assign(plan, pl);
    if (PLAN_LOG) ((globalThis as { __toyPlans?: Record<string, string> }).__toyPlans ??= {})[`${sh.t0.toFixed(2)} ${kind} ${sh.subject}`] = JSON.stringify(plan, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v));
    if (DEBUG_CAM) console.warn(`[toy-plan] ${kind} ${sh.subject} ${sh.t0.toFixed(2)} ${JSON.stringify(plan)} blockers ${samples.map((s) => s.blockers.length).join(',')}`);
    return plan;
  }

  private boxes = new Map<string, THREE.Box3 | null>();
  private shapes = new Map<string, THREE.Vector3[]>();

  /**
   * points over a prop's own parts (each mesh's box on a 3×3×3 grid, in the prop's frame), not over the box round
   * all of it: the box with its plant is a crate and a few stems, and the corners of the box round both are air
   * (a single framed clear of the crate counted a lit wedge of nothing over the stems' height)
   */
  private localShape(name: string): THREE.Vector3[] {
    const got = this.shapes.get(name);
    if (got) return got;
    const p = this.set.prop(name);
    const out: THREE.Vector3[] = [];
    if (p) {
      p.obj.updateWorldMatrix(true, true);
      const inv = p.obj.matrixWorld.clone().invert();
      const L = (a: number, b: number) => [a, (a + b) / 2, b];
      p.obj.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        // (a prop's effect meshes, userData.fx from the set, aren't its body: the kettle's steam plane made it 0.735 m
        // tall and 0.45 m wide, and the hands kept clear of that pushed June's hand 35 cm forward in 16's put-down)
        if (!(o as THREE.Mesh).isMesh || !g || o.userData.fx) return;
        if (!g.boundingBox) g.computeBoundingBox();
        const bx = g.boundingBox!.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld));
        for (const x of L(bx.min.x, bx.max.x)) for (const y of L(bx.min.y, bx.max.y)) for (const z of L(bx.min.z, bx.max.z)) out.push(V(x, y, z));
      });
    }
    // (a prop of many parts keeps an even sample of them: the planner prices thousands of cameras on these)
    const step = Math.ceil(out.length / SHAPE_MAX);
    const kept = step > 1 ? out.filter((_, i) => i % step === 0) : out;
    this.shapes.set(name, kept);
    return kept;
  }
  /**
   * an insert's prop's box: with its effect meshes in the films pinned before they were left out (APPROVED_RULES fx),
   * as those were released (01's ice-cube insert came 0.348 m from the glass in 01 r4, 0.272 m once its contact
   * shadow was left out: the glass's base cropped and the hand swamping it, the director 2026-10-12)
   */
  private insertBox(name: string) {
    const id = this.scene.id;
    return this.localBox(name, !FORCE_CAM && !!APPROVED_PLANS[id] && !APPROVED_RULES[id]?.fx);
  }
  /** a prop's bounding box in its own frame (measured once from its meshes; with its effect meshes if `fx`) */
  private localBox(name: string, fx = false) {
    const key = fx ? `${name}|fx` : name;
    if (this.boxes.has(key)) return this.boxes.get(key)!;
    const p = this.set.prop(name);
    let out: THREE.Box3 | null = null;
    if (p) {
      p.obj.updateWorldMatrix(true, true);
      const inv = p.obj.matrixWorld.clone().invert();
      const box = new THREE.Box3();
      p.obj.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        // (a prop's effect meshes, userData.fx from the set, aren't its body: the kettle's steam plane made it 0.735 m
        // tall and 0.45 m wide, and the hands kept clear of that pushed June's hand 35 cm forward in 16's put-down)
        if (!(o as THREE.Mesh).isMesh || !g || (o.userData.fx && !fx)) return;
        if (!g.boundingBox) g.computeBoundingBox();
        box.union(g.boundingBox!.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)));
      });
      if (!box.isEmpty()) out = box;
    }
    this.boxes.set(key, out);
    return out;
  }

  /** points over the big props standing on the table at t (the box with its plant), for keeping faces clear of them */
  private coverPoints(t: number): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (const name of COVER_PROPS) {
      const p = this.set.prop(name);
      if (!p || !p.obj.visible) continue;
      const m = this.perf.propRestAt(name, t);
      const bx = this.localBox(name);
      if (!m || !bx) continue;
      const L = (a: number, b: number) => [a, (a + b) / 2, b];
      for (const x of L(bx.min.x, bx.max.x)) for (const y of [bx.min.y, (bx.min.y + bx.max.y) / 2, bx.max.y, bx.max.y + 0.06]) for (const z of L(bx.min.z, bx.max.z)) out.push(V(x, y, z).applyMatrix4(m));
    }
    return out;
  }

  /** the props the shot's subject holds, as boxes in their own space (HELD_COVER) */
  private ownHeld(holds: PropHold[], f: StageFrame): { inv: THREE.Matrix4; box: THREE.Box3 }[] {
    const out: { inv: THREE.Matrix4; box: THREE.Box3 }[] = [];
    const st = f.shot.subject ? f.state.actors[f.shot.subject] : undefined;
    if (!st) return out;
    for (const h of holds) {
      if (!h.grip || (st.hold.L !== h.prop && st.hold.R !== h.prop)) continue;
      const p = this.set.prop(h.prop);
      const box = this.localBox(h.prop);
      if (!p || !box) continue;
      out.push({ inv: h.grip.clone().multiply(p.grip.clone().invert()).invert(), box });
    }
    return out;
  }
  /** a figure's cranium centre and its half-width across with the hair (world), as posed now (TANGENT's outline) */
  private skullOf(id: string): { c: THREE.Vector3; rx: number } | undefined {
    const ch = this.chars.get(id);
    if (!ch) return undefined;
    ch.headGroup.updateWorldMatrix(true, false);
    const M = ch.headGroup.matrixWorld, cr = FACE[ch.id].cranium;
    return { c: V(cr.c[0], cr.c[1], cr.c[2]).applyMatrix4(M), rx: (cr.r[0] + TANGENT.hair) * M.getMaxScaleOnAxis() };
  }
  /** points on a figure's face as posed now: the eyes, the nose, the mouth and its corners, the chin */
  private facePoints(id: string): THREE.Vector3[] {
    const c = this.chars.get(id);
    if (!c) return [];
    c.headGroup.updateWorldMatrix(true, false);
    const M = c.headGroup.matrixWorld;
    const A = c.anchors, F = FACE[c.id];
    const loc: [number, number, number][] = [
      [A.eyeL[0], A.eyeL[1], A.eyeL[2]], [-A.eyeL[0], A.eyeL[1], A.eyeL[2]], [A.nose[0], A.nose[1], A.nose[2]],
      [A.mouth[0], A.mouth[1], A.mouth[2]], [0.025, A.mouth[1], A.mouth[2] - 0.005], [-0.025, A.mouth[1], A.mouth[2] - 0.005],
      [F.chin.c[0], F.chin.c[1] - F.chin.r[1] * 0.5, F.chin.c[2] + F.chin.r[2] * 0.5],
    ];
    return loc.map((l) => V(l[0], l[1], l[2]).applyMatrix4(M));
  }

  /** the props held by anyone but the shot's subject: a 3×3×3 grid of world points over each one's box */
  private heldBlockers(holds: PropHold[], f: StageFrame): Blocker[] {
    const out: Blocker[] = [];
    for (const h of holds) {
      if (!h.grip) continue;
      const holder = Object.entries(f.state.actors).find(([, a]) => a.hold.L === h.prop || a.hold.R === h.prop)?.[0];
      if (!holder || holder === f.shot.subject) continue;
      const p = this.set.prop(h.prop);
      const shape = this.localShape(h.prop);
      if (!p || !shape.length) continue;
      const obj = h.grip.clone().multiply(p.grip.clone().invert());
      out.push({ pts: shape.map((v) => v.clone().applyMatrix4(obj)), by: holder });
    }
    return out;
  }

  /** how much a page or phone is in `id`'s hand round t (0..1): each hold eased in and out over ±PAGE_EASE s about its
   *  start and end (pure: the holds are found in the Blocking once per actor, their ends to a millisecond) */
  private pageWeight(id: string, t: number, now = false) {
    if (now) {
      const h = this.scene.blocking.at(t).actors[id]?.hold;
      return h && (h.L === 'letter' || h.R === 'letter' || h.L === 'phone' || h.R === 'phone') ? 1 : 0;
    }
    let iv = this.pageHolds.get(id);
    if (!iv) {
      iv = [];
      const held = (tt: number) => {
        const h = this.scene.blocking.at(tt).actors[id]?.hold;
        return !!h && (h.L === 'letter' || h.R === 'letter' || h.L === 'phone' || h.R === 'phone');
      };
      const edge = (a: number, b: number) => {
        const va = held(a);
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          if (held(m) === va) a = m;
          else b = m;
        }
        return (a + b) / 2;
      };
      const dt = 0.05, end = this.scene.timing.duration + 0.1;
      let on: number | null = held(0) ? -1e3 : null;
      for (let tt = dt; tt <= end; tt += dt) {
        const h = held(tt);
        if (h && on === null) on = edge(tt - dt, tt);
        if (!h && on !== null) {
          iv.push([on, edge(tt - dt, tt)]);
          on = null;
        }
      }
      if (on !== null) iv.push([on, 1e3]);
      this.pageHolds.set(id, iv);
    }
    const S = (x: number) => smooth01((x + PAGE_EASE) / (2 * PAGE_EASE));
    let w = 0;
    for (const [a, b] of iv) w += S(t - a) - S(t - b);
    return Math.max(0, Math.min(1, w));
  }
  private pageHolds = new Map<string, [number, number][]>();

  /**
   * a portrait close or single, sized by height: headroom over the hair, the eyes high in the frame, down
   * to mid-chest (close) or the waist (single). The push-in raises the bottom edge; the headroom holds.
   */
  private portraitSingle(f: StageFrame, cam: CamPose): CamPose | null {
    const id = f.shot.subject;
    const c = id ? this.chars.get(id) : undefined;
    if (!c || !c.root.visible) return null;
    // (as the camera follows the head: STEADY's shift, while the frame's camera is made)
    const sh = this.camShift ?? V();
    const sf = this.steadyFace;
    const eye = sf ? sf.eye.clone() : c.eyeWorld().add(sh);
    const crown = sf ? sf.crown.clone() : c.crownWorld().add(sh);
    const close = f.shot.kind === 'close';
    const yTop = Math.max(crown.y, eye.y + 0.18) + (close ? PORTRAIT_CLOSE.headroom : PORTRAIT_SINGLE.headroom);
    const pushU = f.shot.push * smooth01(f.shot.u);
    // (a page or phone in hand, eased in and out over PAGE_EASE: taken as a switch, it stepped the frame 13.7° as Felix
    // picked up his letter in 01's portrait single at 27.8 s, and 8° as he put the phone down in 02 at 13.9 s)
    const page = this.planning ? (this.pageWeight(id!, f.t, true)) : this.pageWeight(id!, f.t);
    // (how far under the eyes the frame ends: R3_FRAME.below for the round's smaller heads)
    const below = R3_FRAME.off ? (close ? PORTRAIT_CLOSE.below : PORTRAIT_SINGLE.below) : close ? R3_FRAME.below.close : R3_FRAME.below.single;
    const Vh = (yTop - (eye.y - below)) * (1 - 0.14 * pushU) * (1 + 0.12 * page);
    const fov = close ? 30 : 32;
    const dist = Vh / 2 / Math.tan((fov * Math.PI) / 360);
    const dirH = cam.pos.clone().sub(cam.target).setY(0).normalize();
    // aimed between the skull's centre and the eyes: the face keeps a little lead room, the back of the head stays in
    const hc = (sf ? sf.head.clone() : c.headWorld().add(sh)).lerp(eye, 0.35);
    // a page or phone in the subject's hand is part of the shot: the aim takes it in (the narrow frame would lose it),
    // toward the hand that's up (holding the page), the higher of the two, blended over PAGE_HAND as they pass (taken
    // outright, the aim jumped between the hands; as the hand the Blocking says holds it, the released films' plans
    // changed where the other hand was the higher)
    if (page > 0) {
      const hL = this.steadyHands ? this.steadyHands.L.clone() : new THREE.Vector3().setFromMatrixPosition(c.handWorld('L')).add(sh);
      const hR = this.steadyHands ? this.steadyHands.R.clone() : new THREE.Vector3().setFromMatrixPosition(c.handWorld('R')).add(sh);
      const hp = hR.clone().lerp(hL, this.steadyHands?.w ?? smooth01((hL.y - hR.y + PAGE_HAND) / PAGE_HAND));
      hc.x += (hp.x - hc.x) * PORTRAIT_PROP_PULL * page;
      hc.z += (hp.z - hc.z) * PORTRAIT_PROP_PULL * page;
    }
    // the whole head (hair, ears) stays in frame with margin; only a page may crop
    {
      const dirH0 = cam.pos.clone().sub(cam.target).setY(0).normalize();
      const right = V(-dirH0.z, 0, dirH0.x);
      const head = sf ? sf.head.clone() : c.headWorld().add(sh);
      const halfW = ((Vh / 2) * 9) / 16;
      const lim = Math.max(0, halfW * 0.93 - PORTRAIT_HEAD_R * (c.S / 1.45));
      const off = hc.clone().sub(head).dot(right);
      // (a soft knee into the limit: tanh past lim − knee, its slope 1 there, so a moving aim eases to a stop)
      const knee = lim * PORTRAIT_HEAD_KNEE;
      const a = Math.abs(off);
      if (knee > 1e-6 && a > lim - knee) hc.addScaledVector(right, Math.sign(off) * (lim - knee + knee * Math.tanh((a - lim + knee) / knee)) - off);
      else if (a > lim) hc.addScaledVector(right, Math.sign(off) * lim - off);
    }
    // the camera stays at eye height and tilts down to the frame's centre; the tilt would push the crown out of a
    // frame sized for a level view, so the distance and the aim are solved for the tilted frame: its top edge at yTop
    // (the headroom), its bottom at yTop − Vh
    const h = eye.y + 0.02 + Math.sin(f.t * 0.23 + 1.3) * HEAD * 0.024;
    const half = (fov * Math.PI) / 360;
    const u = yTop - h, v = yTop - Vh - h;
    let d = dist, aim = 0;
    for (let i = 0; i < 4; i++) {
      aim = (Math.atan2(u, d) + Math.atan2(v, d)) / 2;
      d = (u - v) / (Math.tan(aim + half) - Math.tan(aim - half));
    }
    const target = V(hc.x, h + d * Math.tan(aim), hc.z);
    const pos = V(hc.x, h, hc.z).addScaledVector(dirH, d);
    pos.addScaledVector(V(-dirH.z, 0, dirH.x), Math.sin(f.t * 0.31) * HEAD * 0.04);
    return { pos, target, fov, focus: pos.distanceTo(eye) };
  }

  /** a chair slides out for its sitter to get in or out, and in with them (perform.ts chairOffset, shared with the body) */
  private chairOut(f: StageFrame, seat: string) {
    return this.perf.chairOffset(seat, f.t);
  }

  private spotSpecs: { list: { sp: SpotSpec; rel: number }[] } | null = null;
  /**
   * the warm lamps' place, aim and cone, from the set's lights (or the set's values), each with its strength beside the
   * pendant's: the pendant, the entry light, the kitchen's work light (it lights a face at the counter)
   */
  private spots() {
    if (this.spotSpecs) return this.spotSpecs;
    const L = this.set.lights;
    const spec = (l: THREE.SpotLight | undefined, pos: THREE.Vector3, fb: { aim: [number, number, number]; cone: number; penumbra: number }): SpotSpec => {
      if (l) {
        l.updateMatrixWorld(true);
        l.target.updateMatrixWorld(true);
        const p = new THREE.Vector3().setFromMatrixPosition(l.matrixWorld);
        const tg = new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld);
        return { pos: p, axis: tg.sub(p).normalize(), cone: l.angle, penumbra: l.penumbra };
      }
      return { pos: pos.clone(), axis: V(...fb.aim).sub(pos).normalize(), cone: fb.cone, penumbra: fb.penumbra };
    };
    const lv = this.lightLevels;
    const list = [{ sp: spec(L?.pendant, this.set.bulb, PENDANT_FALLBACK), rel: 1 }, { sp: spec(L?.entry, V(...ENTRY_LIGHT), ENTRY_FALLBACK), rel: lv ? lv.entry / lv.pendant : ENTRY_FALLBACK.rel }];
    if (L?.work && lv?.work) list.push({ sp: spec(L.work, L.work.position, { aim: [0, 0, 0], cone: 1, penumbra: 1 }), rel: lv.work / lv.pendant });
    this.spotSpecs = { list };
    return this.spotSpecs;
  }
  /** the warm lamps' light at a face (EXPOSE), each at its strength beside the pendant's */
  private lampLevelAt(eye: THREE.Vector3, faceFwd: THREE.Vector3, iso = false) {
    let sum = 0;
    for (const { sp, rel } of this.spots().list) sum += rel * spotLevelAt(sp, eye, faceFwd, iso);
    return sum;
  }
  private seatedLev = new Map<boolean, number>();
  /** the lamps' light on a face seated at the table (the mean of the two seats): the family's reference exposure */
  private seatedLevel(iso = false) {
    const hit = this.seatedLev.get(iso);
    if (hit) return hit;
    let sum = 0;
    for (const s of Object.values(SEATS)) {
      // (the eye; for the flag's iso level, over the hips at the head's height)
      const eye = V(s.hip[0], s.hip[1] + (iso ? 0.74 : 0.7), s.hip[2]).addScaledVector(V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), iso ? 0.0 : 0.06);
      sum += this.lampLevelAt(eye, V(Math.sin(s.yaw), 0, Math.cos(s.yaw)), iso);
    }
    this.seatedLev.set(iso, sum / 2);
    return sum / 2;
  }

  /**
   * the close-up key's direction from a head (world, unit): CLOSE_LIGHT.key. `faceFwd` the face's forward (world), `side`
   * +1 when the lamp is on the lens's right, -1 on its left, between them while the head crosses the lamp's line (the key
   * swings through the lens)
   */
  private closeKeyDir(cam: THREE.Camera, head: THREE.Vector3, faceFwd: THREE.Vector3, side: number) {
    const toCam = cam.position.clone().sub(head).setY(0);
    if (toCam.lengthSq() < 1e-8) toCam.set(0, 0, 1);
    toCam.normalize();
    const right = V(-toCam.z, 0, toCam.x).multiplyScalar(-1);
    const K = CLOSE_LIGHT.key;
    const fh = faceFwd.clone().setY(0);
    const fx = fh.lengthSq() > 1e-8 ? fh.normalize().dot(right) : 0;
    const turn = Math.atan2(fx, fh.dot(toCam));
    const yaw = Math.min(K.max, Math.max(K.min, Math.max(0, turn * side) + K.lead));
    const h = toCam.multiplyScalar(Math.cos(yaw)).addScaledVector(right, side * Math.sin(yaw)).normalize();
    const pitch = K.pitch;
    return h.multiplyScalar(Math.cos(pitch)).addScaledVector(UP_V, Math.sin(pitch)).normalize();
  }
  /** the close-up rim (CLOSE_LIGHT.rim): a soft panel behind the head, on the side away from the key, facing it */
  private closeRim(head: THREE.Vector3, cam: THREE.Camera, keySide: number, lit: number, warm = 0) {
    const sp = this.rimLight;
    if (!sp) return;
    const R = CLOSE_LIGHT.rim;
    const away = cam.position.clone().sub(head).setY(0).normalize().negate();
    const right = V(-away.z, 0, away.x);
    // (away from the key: the key's side of the lens, -1 … 1, seen from behind the head, is the other way round)
    const h = away.multiplyScalar(Math.cos(R.yaw)).addScaledVector(right, -keySide * Math.sin(R.yaw)).normalize();
    const dir = h.multiplyScalar(Math.cos(R.pitch)).addScaledVector(UP_V, Math.sin(R.pitch)).normalize();
    // (clear of the furniture, the same solid angle at the head: RIM_CLEAR)
    const cl = RIM_CLEAR.off ? { d: R.dist, at: '' } : rimClear(head, dir, R.dist, R.w, R.h);
    sp.position.copy(head).addScaledVector(dir, cl.d);
    sp.width = (R.w * cl.d) / R.dist;
    sp.height = (R.h * cl.d) / R.dist;
    // (an area light shines along its -z: lookAt turns that to the head)
    sp.lookAt(head);
    sp.updateMatrixWorld();
    sp.color.set(R.col);
    if (warm > 0) sp.color.lerp(new THREE.Color(R3_RIM_DAY), Math.min(1, warm));
    sp.intensity = R.i * lit;
    return cl;
  }

  private lightCast(cin: Cinema, f: StageFrame) {
    const cam = cin.camera;
    cam.updateMatrixWorld(true);
    const viewQ = cam.quaternion.clone().invert();
    const glow = this.set.screenGlow?.() ?? { laptop: f.state.props.laptop?.value === 'on' ? 1 : 0, phone: 0 };
    const lapPos = glow.laptopPos ?? V(PROP_REST.laptop.pos[0], TABLE.top + 0.12, PROP_REST.laptop.pos[2]);
    // (lit from the switch's click, as the room is: the lamp prop turns 'off' when the hand is on the switch, CORD.click
    // before the light goes, and the skin's made-up key, fill and bounce went with the prop, 0.1 s ahead of the room: 10's
    // switch-off wide at 45.47, the faces 15% darker for three frames while the room stayed lit. A switch on is keyed to
    // the click already, through the set's dark)
    const lampOn = f.state.props.lamp?.value !== 'off' || (this.set.lampNow ?? 0) >= 1;
    // the dark kitchen (lamp off): the moon keys the eyes, the street's sodium kicks the window-side cheek
    const dl = this.set.darkLights?.() ?? null;
    const dark = dl?.dark ?? (lampOn ? 0 : 1);
    if (this.phoneSpot) {
      this.phoneSpot.intensity = 0;
      this.phoneSpot.userData.amt = 0;
    }
    // the close-up light (CLOSE_LIGHT) goes to the subject of a shot on a face (never under a forced or free camera,
    // `&toycam`: it would switch on and off at the film's own cuts while that camera holds, as in the gauntlet's 14 kettle
    // moment at 1.70, critic r9)
    const closeOn = !CLOSE_OFF && !FORCE_CAM && (f.shot.kind === 'close' || f.shot.kind === 'single' || f.shot.kind === 'ots');
    if (this.rimLight) this.rimLight.intensity = 0;
    for (const [id, c] of this.chars) {
      if (!c.root.visible) continue;
      const eye = c.eyeWorld();
      const toView = (w: THREE.Vector3) => w.clone().applyQuaternion(viewQ).normalize();
      const bulbKey = toView(this.set.bulb.clone().sub(eye));
      const key = dl && dark > 0 ? bulbKey.clone().lerp(toView(dl.moonDir.clone()), dark).normalize() : bulbKey;
      const keyCol = new THREE.Color(1.05, 0.78, 0.52).multiplyScalar(lampOn ? 1 - dark : 0.15 * (1 - dark));
      if (dl && dark > 0) keyCol.add(new THREE.Color(0.62, 0.66, 0.74).multiplyScalar(dark));
      const win = toView(V(WINDOW.cx, 1.6, ROOM.back).sub(eye));
      const camDir = V(0, 0, 1);
      // (the close-up key, CLOSE_LIGHT: from the lens turned `yaw` toward the motivated key's side and `pitch` up, round the head)
      // (its side, -1 … 1: the lamp's side of the lens over STEADY's window, steadyEyes; the live side without it)
      let closeSide = key.x >= 0 ? 1 : -1;
      if (closeOn && id === f.shot.subject && this.steadyEyes?.length) {
        let ss = 0, sw = 0;
        for (const e of this.steadyEyes) {
          ss += e.w * (toView(this.set.bulb.clone().sub(e.p)).x >= 0 ? 1 : -1);
          sw += e.w;
        }
        if (sw > 0) closeSide = ss / sw;
      }
      const closeKey = closeOn && id === f.shot.subject ? this.closeKeyDir(cam, c.headWorld(), V(0, 0, 1).applyQuaternion(c.headQuat()), closeSide) : null;
      const closeKeyV = closeKey ? toView(closeKey) : null;
      // (a little of it in the wides and two-shots, for everyone: R3_WIDE)
      const wideOn = !R3_WIDE.off && !CLOSE_OFF && !FORCE_CAM && !closeKey && (f.shot.kind === 'wide' || f.shot.kind === 'establish' || f.shot.kind === 'two');
      const wideKeyV = wideOn ? toView(this.closeKeyDir(cam, c.headWorld(), V(0, 0, 1).applyQuaternion(c.headQuat()), Math.max(-1, Math.min(1, key.x / R3_WIDE.soft)))) : null;
      if (DEBUG_CAM && closeKey && closeKeyV) console.warn(`[toy-close] t ${f.t.toFixed(2)} ${id} key world ${closeKey.toArray().map((x) => x.toFixed(2))} view ${closeKeyV.toArray().map((x) => x.toFixed(2))} cam ${cam.position.toArray().map((x) => x.toFixed(2))} head ${c.headWorld().toArray().map((x) => x.toFixed(2))} bulb x ${key.x.toFixed(3)}`);
      const catch1 = (closeKeyV ?? key).clone().multiplyScalar(0.45).add(camDir.clone().multiplyScalar(0.55)).add(V(-0.08, 0.12, 0)).normalize();
      // the screens on the skin: near-white cyan (never saturated blue: skin keeps its hue at night)
      // (June sits at the laptop: in the dark it lights her face fully; under the lamp it is a trace, like Felix's)
      // (anyone else only from in front of the screen: it faces June's chair, and Felix behind the lid caught a cyan cast)
      const lapFront = V(SEATS['chair-june'].hip[0] - lapPos.x, 0, SEATS['chair-june'].hip[2] - lapPos.z).normalize();
      const inFront = smooth01(V(eye.x - lapPos.x, 0, eye.z - lapPos.z).normalize().dot(lapFront) * 2.5);
      // (June at her own laptop takes it whole in the dark, a trace with the lamp on; away from it, as anyone does: at the
      // window, 1.5 m off and turned away, she caught it all the same)
      const juneAt = 1 - ss01((eye.distanceTo(lapPos) - 0.65) / 0.45);
      const nearLaptop = (id === 'JUNE' ? glow.laptop * (dark + (1 - dark) * LAPTOP_LIT) * juneAt : glow.laptop * Math.max(0, 1 - eye.distanceTo(lapPos) / 1.2) * inFront) * (1 - 0.45 * dark);
      const st = f.state.actors[id];
      const holdsPhone = st?.hold?.L === 'phone' || st?.hold?.R === 'phone';
      const phonePos = glow.phonePos;
      // (the phone lights whoever holds it, or reads it on the table close by)
      const nearPhone = phonePos ? glow.phone * Math.max(0, 1 - eye.distanceTo(phonePos) / (holdsPhone ? 0.9 : 0.75)) : 0;
      const usePhone = nearPhone > nearLaptop && phonePos;
      // (a phone held below the face lights it from under the chin: toward the phone and turned PHONE_GLOW.front of the
      // way to the lens, so the face itself reads lit by the message, not only the planes under the chin and nose; on the
      // skin alone, the face and hands, so the light ends at the collar. 11's close as he reads the message: from the
      // phone straight up, the glow reached the frontal face at 6% of its strength)
      const sDir = usePhone ? toView(phonePos!.clone().sub(eye)).lerp(V(0, 0, 1), PHONE_GLOW.front).normalize() : toView(lapPos.clone().sub(eye));
      const sAmt = usePhone ? nearPhone * SCREEN_ON_SKIN.phone * PHONE_GLOW.skin : nearLaptop * SCREEN_ON_SKIN.laptop;
      if (usePhone && this.phoneSpot && nearPhone > (this.phoneSpot.userData.amt ?? 0)) {
        // (from the screen at the face, aimed a little under the eyes; the strongest reader takes it)
        this.phoneSpot.position.copy(phonePos!);
        this.phoneSpot.target.position.copy(eye).add(V(0, -PHONE_GLOW.aimDown, 0));
        this.phoneSpot.target.updateMatrixWorld();
        this.phoneSpot.intensity = PHONE_GLOW.spot.i * nearPhone;
        this.phoneSpot.userData.amt = nearPhone;
      }
      // (the screen's catchlight in the iris he reads it with: where the eye's surface faces along the gaze, at the phone,
      // the reflection that reaches the lens comes from R = 2(V·g)g - V; the screen's own reflection sits above it on the
      // white, under the lid as he looks down. Taken `catchFront` of the way from the iris toward the screen's own)
      const pv = usePhone ? toView(phonePos!.clone().sub(eye)) : null;
      const catchDir = pv ? pv.clone().multiplyScalar(2 * pv.z).sub(camDir).lerp(pv, PHONE_GLOW.catchFront).normalize() : sDir.clone().multiplyScalar(0.6).add(camDir.clone().multiplyScalar(0.4)).normalize();
      const catchAmt = usePhone ? nearPhone * PHONE_GLOW.catch : Math.max(nearLaptop, nearPhone) * 1.2;
      c.lightEyes({
        key: { dir: key, col: keyCol },
        fill: { dir: win, col: new THREE.Color(0.08, 0.11, 0.2).multiplyScalar(1 - 0.5 * dark) },
        blue: { dir: sDir, col: new THREE.Color(0.35, 0.5, 0.75).multiplyScalar(Math.max(nearLaptop, nearPhone)) },
        amb: new THREE.Color(0.05, 0.045, 0.05),
        catch1,
        catch2: V(0.22, -0.16, 1).normalize(),
        catchBlue: catchDir,
        catchBlueAmt: catchAmt,
      });
      // skin exposure: a face far from the lamp (the entry, the counter, the window) gets a soft warm key on its
      // skin from the camera side, sized by how much less lamp it gets than a face at the table, so the family's
      // skin reads the same tone wherever they stand (clothes keep the room's light). A face at the table gets
      // none: the lamp itself is the reference, and the key is the same for everyone at the same distance
      const dB = eye.distanceTo(this.set.bulb);
      const faceFwd = V(0, 0, 1).applyQuaternion(c.headQuat());
      const lampLev = this.lampLevelAt(eye, faceFwd);
      const ref = this.seatedLevel();
      const lit = (lampOn ? 1 : 0) * (1 - dark);
      const deficit = Math.max(0, ref - lampLev) * lit;
      // (a face over the reference is flagged: its skin takes less of the lamps' direct light; judged as if the lamp-side
      // cheek faced it, whichever way the face turns: a round toy head always shows one)
      // (over the hips at the head's height: where the person is, not where the head has turned or leaned: at the cone's
      // edge a few centimetres swing the modelled light by a fifth, which the round, wrapped toy head never shows)
      const isoRef = this.seatedLevel(true);
      const hips = c.jointWorld('hips');
      const excess = (Math.max(0, this.lampLevelAt(V(hips.x, c.headWorld().y, hips.z), faceFwd, true) - isoRef) / isoRef) * ref * lit;
      // (standing, not seated: the spot's own direct factor, exposeDirect)
      const flag = Math.max(EXPOSE.flagMin, (ref * (1 + EXPOSE.floor)) / (ref * (1 + EXPOSE.floor) + excess)) * (c.jointWorld('hips').y > SEAT_HIPS ? exposeDirect(eye) : 1);
      // (the grey hour by the window: SKIN_DAY)
      const ns = night(f.clock);
      const gh = ns.grey * (1 - ns.dawn);
      const winC = V(Math.min(WINDOW.x1, Math.max(WINDOW.x0, eye.x)), eye.y, WINDOW.glassZ);
      const toWin = winC.clone().sub(eye).setY(0);
      const winNear = gh * (1 - smooth01((toWin.length() - SKIN_DAY.near) / (SKIN_DAY.far - SKIN_DAY.near)));
      const toCamH = cam.position.clone().sub(eye).setY(0).normalize();
      const camWin = gh * Math.max(0, toCamH.dot(toWin.normalize()));
      // (the close-up light follows the lamp's own eased level, not the switch: CLOSE_LIGHT)
      const closeLit = this.set.lampNow ?? lit;
      c.setSkinDirect(flag * (1 - SKIN_DAY.direct * winNear) * (closeKey ? 1 - (1 - CLOSE_LIGHT.direct) * closeLit : wideKeyV ? 1 - (1 - R3_WIDE.direct) * closeLit : 1));
      // (in the frame of a level camera: from the camera side tilted up, leaning toward the lamp, as a level camera sees it,
      // however far this one looks down: a high single and a level close light the same face the same)
      const fwdH = V(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize();
      const back = fwdH.clone().negate();
      const bulbW = this.set.bulb.clone().sub(eye).normalize();
      const bb = bulbW.dot(back);
      const bulbLevel = bulbW.addScaledVector(back, Math.max(0.2, bb) - bb);
      const eW = UP_V.clone().multiplyScalar(EXPOSE.up).add(back).addScaledVector(bulbLevel, EXPOSE.lampSide).normalize();
      const eDir = toView(eW);
      const eCol = new THREE.Color(...EXPOSE.col).multiplyScalar(EXPOSE.k * deficit * exposeGain(eye, f.state) * (1 - SKIN_DAY.key * camWin));
      // with the lamp off, a cool fill from the camera's side (the moon and the laptop's spill): the skin keeps its tone,
      // its lit cheek at about two-thirds of the lamp's instead of a third (10 after the switch, 13's dark opening read as
      // a much deeper brown, another person rather than a dark room)
      if (lit < 1) eCol.add(new THREE.Color(...DARK_FILL.col).multiplyScalar(DARK_FILL.k * (1 - lit)));
      // (the dawn: a face the sun doesn't reach through the window takes more of the warm key: SKIN_DAWN)
      if (ns.dawn > 0 && ns.sunDir.z < -1e-3) {
        const q = eye.clone().addScaledVector(ns.sunDir, (WINDOW.glassZ - eye.z) / ns.sunDir.z);
        const sun = q.x > WINDOW.x0 && q.x < WINDOW.x1 && q.y > WINDOW.y0 && q.y < WINDOW.y1 ? 1 : 0;
        eCol.add(new THREE.Color(...EXPOSE.col).multiplyScalar(SKIN_DAWN.k * ns.dawn * (1 - sun) * lit));
      }
      const sCol = new THREE.Color(...SCREEN_ON_SKIN.col).multiplyScalar(sAmt);
      const eI = eCol.r + eCol.g + eCol.b, scI = sCol.r + sCol.g + sCol.b;
      if (closeKey && closeKeyV) {
        // (the subject of a shot on a face: the made-up key turns to the close key's side, and the lamp's share it gave up
        // comes back from there: CLOSE_LIGHT)
        eCol.add(new THREE.Color(...EXPOSE.col).multiplyScalar(EXPOSE.k * Math.min(lampLev, ref) * closeLit * CLOSE_LIGHT.key.k));
        c.setKey(closeKeyV, eCol);
        const cl = this.closeRim(c.headWorld(), cam, closeSide, closeLit, R3_OFF ? 0 : Math.max(ns.dawn, ns.day, ns.grey));
        if (RIM_LOG && cl && cl.at) ((globalThis as any).__toyRimLog ??= []).push({ t: +f.t.toFixed(3), id, d: +cl.d.toFixed(3), at: cl.at, shot: `${f.shot.kind} ${f.shot.t0}` });
      } else if (wideKeyV) {
        // (the lamp's share the skin gave up, back from the lamp's side of the lens; with the made-up exposure key, one light)
        const wCol = new THREE.Color(...EXPOSE.col).multiplyScalar(EXPOSE.k * Math.min(lampLev, ref) * closeLit * R3_WIDE.k);
        const wI = wCol.r + wCol.g + wCol.b;
        const dir = eI > 0.005 ? eDir.clone().multiplyScalar(eI).addScaledVector(wideKeyV, wI).normalize() : wideKeyV;
        c.setKey(eI + wI > 0.005 ? dir : null, eCol.add(wCol));
      } else c.setKey(eI > 0.005 ? eDir : null, eCol);
      if (scI > 0.005) c.setGlow(sDir, sCol);
      else if (closeKey && R3_CLOSE.cool > 0) {
        // (the shade's cool fill, from the side of the lens away from the key: R3_COOL)
        const night01 = 1 - Math.min(1, Math.max(ns.dawn, ns.day, ns.grey));
        c.setGlow(V(-closeSide * R3_COOL.side, R3_COOL.up, R3_COOL.front).normalize(), new THREE.Color(...R3_COOL.col).multiplyScalar(R3_CLOSE.cool * closeLit * night01));
      } else c.setGlow(null, new THREE.Color(0, 0, 0));
      if (DEBUG_CAM) console.warn(`[toy-skin] t ${f.t.toFixed(2)} ${id} dB ${dB.toFixed(2)} lampLev ${lampLev.toFixed(3)} ref ${ref.toFixed(3)} deficit ${deficit.toFixed(3)} flag ${flag.toFixed(2)} eI ${eI.toFixed(2)} laptop ${nearLaptop.toFixed(2)} phone ${nearPhone.toFixed(2)} scI ${scI.toFixed(2)}`);
      // fill: the lit table top's warm bounce; in the dark, a low sodium kick from the street in the window
      const tableP = V(eye.x * 0.4, TABLE.top, eye.z * 0.4 + 0.15);
      // (a floor of it everywhere: a face by the door or the window never drops to a dark silhouette beside a lit one)
      const near = Math.max(FILL_FLOOR, 1 - Math.hypot(eye.x, eye.z) / 2.2);
      const bounceDir = toView(tableP.sub(eye));
      const bounceCol = new THREE.Color(1.0, 0.72, 0.48).multiplyScalar(FILL * near * (lampOn ? 1 : 0.1) * (1 - dark));
      const baseDir = bounceDir;
      const baseCol = bounceCol;
      if (dl && dark > 0) {
        const cityDir = toView(dl.cityPos.clone().sub(eye));
        const cityCol = dl.cityCol.clone().multiplyScalar((id === 'JUNE' ? CITY_KICK_JUNE : CITY_KICK) * dark);
        c.setFill(baseDir.clone().lerp(cityDir, dark).normalize(), baseCol.add(cityCol));
      } else c.setFill(baseDir, baseCol);
    }
  }
}

/**
 * the master for a shot: the set's wide, unless from it one head hides another (or someone leaves the
 * frame) at some point in the shot; then the best of the set's other cameras or of generated angles on
 * the master's side. Sampled across the shot from the Blocking alone (approxHeadPure), so it is a pure
 * function of the scene and the shot, and never changes mid-shot.
 */
/** a generated master stands at least this far from every head across its shot (m, on the floor) */
const WIDE_NEAR = 1.8;
/** a portrait two-shot holds both faces if their heads are within these of the frame's edges (NDC: sides, top, bottom) */
const TWO_FIT = { x: 0.8, top: 0.85, bottom: 0.7 };
/** a generated master stands at least this far from every set piece (m) */
const WIDE_SOLID = 0.6;
/** a master with the coats filling more than `from` of its frame within FG_CLUTTER.lens of the lens is marked down `w` × that share, per sample */
const FG_WIDE = { from: 0.05, w: 4 };
/**
 * a head a master can't pan to (behind its lens, or more than `angle` rad off its aim) costs `cost` more than one
 * merely outside its frame, per sample: a follow can't reach it (10's portrait wide of June at the wall switch stood at
 * the door camera with the switch behind it, and the follow swung a radian and back)
 */
const WIDE_UNSEEN = { angle: 1.2, cost: 2 };
/**
 * generated masters stand within this angle (rad) either way of the master's side, round the heads' middle: further
 * round (to 1.6) they saw the talk from beside it, faces from behind: 13's portrait opening, once the estimated heads
 * sat where the posed ones do, took a camera by the front door with Felix's back filling the frame's side
 */
const WIDE_AZ = 0.8;
/**
 * a released film's plan for this shot (look-approved.ts), matched at its start or else at the cut it had before
 * MOVE_CUT waited for its subject's move (director.ts `cut`): that plan keeps its own clock (`t0`, its swing keys' zero),
 * so a close that waits for a sit frames the seated actor as the released close did once they sat (04, 16)
 */
function pinnedPlan(scene: SceneInfo, sh: { kind: string; t0: number; subject?: string; cut?: number }, asp: string): { e: ApprovedPlan; t0: number } | undefined {
  const i = scene.director.shots.findIndex((s) => s.t0 === sh.t0);
  for (const t of sh.cut !== undefined ? [sh.t0, sh.cut] : [sh.t0]) {
    const e = approvedFor(APPROVED_PLANS[scene.id], { asp, kind: sh.kind, subject: sh.subject ?? '', t0: beforeRetime(scene.timing, t), i });
    if (e) return { e, t0: t };
  }
  return undefined;
}
export function pickWide(scene: SceneInfo, shot: { kind: string; t0: number; t1: number }, cams: Record<string, CamPose>, aspect: number): CamPose {
  // (a released film's master as it was rendered: look-approved.ts. 01's opening, for one, is a master the search has
  // since ruled out, by the 0.6 m keep-out and WIDE_AZ: the director kept the live composition, 2026-10-10)
  const asp = aspect < 1 ? 'port' : 'land';
  const ok = approvedFor(APPROVED_WIDES[scene.id], { asp, kind: shot.kind, t0: beforeRetime(scene.timing, shot.t0), i: scene.director.shots.findIndex((s) => s.t0 === shot.t0) });
  if (ok) {
    const pos = V(ok.pos[0], ok.pos[1], ok.pos[2]), target = V(ok.target[0], ok.target[1], ok.target[2]);
    return { pos, target, fov: ok.fov, focus: pos.distanceTo(target) };
  }
  const ids = scene.cast.filter((id) => CAST[id]);
  const samples: THREE.Vector3[][] = [];
  const t0 = shot.t0, t1 = Math.min(shot.t1, t0 + 12);
  const n = Math.max(6, Math.min(48, Math.ceil((t1 - t0) / 0.25)));
  for (let k = 0; k < n; k++) {
    const t = t0 + ((t1 - t0) * (k + 0.5)) / n;
    samples.push(ids.map((id) => approxHeadPure(scene, id, t)).filter((h): h is THREE.Vector3 => !!h));
  }
  const score = (c: CamPose) => {
    const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.05, 100);
    cam.position.copy(c.pos);
    cam.lookAt(c.target);
    cam.updateMatrixWorld(true);
    let bad = 0;
    for (const hs of samples) {
      const pr = hs.map((h) => {
        const v = h.clone().project(cam);
        const r = (0.25 / Math.max(0.3, h.distanceTo(c.pos))) / Math.tan((c.fov * Math.PI) / 360);
        return { x: v.x, y: v.y, r, z: v.z };
      });
      for (const p of pr) if (Math.abs(p.x) > 0.92 || p.y > 0.92 || p.y < -0.6 || p.z > 1) bad += 1;
      for (const h of hs) {
        const v = h.clone().applyMatrix4(cam.matrixWorldInverse);
        if (v.z > -0.3 || Math.abs(Math.atan2(v.x, -v.z)) > WIDE_UNSEEN.angle) bad += WIDE_UNSEEN.cost;
      }
      // (a head behind the coats on their hooks: 10's opening wide had Felix's face in them)
      for (const h of hs) {
        fgRay.origin.copy(c.pos);
        fgRay.direction.copy(h).sub(c.pos).normalize();
        const dh = h.distanceTo(c.pos);
        if (FG_BOXES.some((b) => fgRay.intersectBox(b, fgHit) && fgHit.distanceTo(c.pos) < dh - 0.1)) bad += 1;
      }
      for (let i = 0; i < pr.length; i++)
        for (let j = i + 1; j < pr.length; j++) {
          const d = Math.hypot((pr[i].x - pr[j].x) * aspect, pr[i].y - pr[j].y);
          const need = (pr[i].r + pr[j].r) * 1.15;
          if (d < need) bad += 1 + (need - d) / need;
        }
    }
    // (the coats filling a corner of the frame from close: 10's opening stood by the front door with them at the lens)
    const fg = fgClutter(c, aspect, undefined, FG_CLUTTER.lens);
    if (fg > FG_WIDE.from) bad += FG_WIDE.w * fg * samples.length;
    return bad;
  };
  let best = cams.wide;
  if (shot.kind !== 'establish' && shot.kind !== 'wide') return best;
  let bs = score(cams.wide) - 0.5; // the master wins ties
  if (bs <= -0.5) return best;
  const cands: (CamPose & { _pen?: number })[] = Object.entries(cams)
    .filter(([name]) => name !== 'wide' && !(name === 'hall' && !ids.includes('ADA')))
    .map(([, c]) => c);
  const all = samples.flat();
  if (all.length) {
    const cen = all.reduce((a, h) => a.add(h), V()).multiplyScalar(1 / all.length);
    const mdir = cams.wide.pos.clone().sub(cams.wide.target).setY(0).normalize();
    for (let az = -WIDE_AZ; az <= WIDE_AZ + 1e-4; az += 0.2)
      for (const hy of [1.3, 1.55, 1.8]) {
        const dir = mdir.clone().applyAxisAngle(V(0, 1, 0), az);
        const pos = cen.clone().addScaledVector(dir, 3.2).setY(hy);
        pos.x = Math.max(ROOM.left + 0.2, Math.min(ROOM.right - 0.2, pos.x));
        pos.z = Math.max(ROOM.back + 0.25, Math.min(ROOM.front - 0.1, pos.z));
        // (and from every set piece by WIDE_SOLID: 06's opening flipped to a master pressed to the left shelf, the
        // shelf filling 38% of the frame within 35 cm of the lens)
        if (insideSolid(pos.x, pos.y, pos.z, WIDE_SOLID) !== null) continue;
        const target = cen.clone().add(V(0, -0.2, 0));
        const cam = new THREE.PerspectiveCamera(50, aspect, 0.05, 100);
        cam.position.copy(pos);
        cam.lookAt(target);
        cam.updateMatrixWorld(true);
        const inv = cam.matrixWorldInverse;
        let need = 0;
        for (const h of all) {
          const v = h.clone().applyMatrix4(inv);
          if (v.z > -0.3) {
            need = 99;
            break;
          }
          need = Math.max(need, (Math.abs(v.x / v.z) / aspect + 0.12) / 0.85, (Math.abs(v.y / v.z) + 0.12) / 0.85);
        }
        if (need > 5 || !camClear(pos, target)) continue;
        // (a master stands back from everyone: one pressed into the wall behind someone's shoulder fills half the
        // frame with their back, however well it scores the heads)
        if (all.some((h) => Math.hypot(h.x - pos.x, h.z - pos.z) < WIDE_NEAR)) continue;
        const fov = Math.max(30, Math.min(58, (Math.atan(need) * 360) / Math.PI));
        cands.push({ pos, target, fov, focus: pos.distanceTo(target), _pen: 0.3 * Math.abs(az) + 0.6 * Math.abs(hy - 1.5) + 0.01 * Math.abs(fov - cams.wide.fov) });
      }
  }
  const ranked: [number, number, CamPose][] = [];
  for (const c of cands) {
    const raw = score(c);
    const sc = raw + (c._pen ?? 0);
    if (DEBUG_CAM) ranked.push([sc, raw, c]);
    if (sc < bs) {
      bs = sc;
      best = c;
    }
  }
  if (DEBUG_CAM) console.warn(`[toy-widescore] ${shot.kind} ${shot.t0.toFixed(2)} master ${(score(cams.wide) - 0.5).toFixed(2)} best ${ranked.sort((a, b) => a[0] - b[0]).slice(0, 4).map(([sc, raw, c]) => `${sc.toFixed(2)}(${raw.toFixed(2)}) ${c.pos.toArray().map((x) => x.toFixed(2))}`).join(' | ')}`);
  return { pos: best.pos.clone(), target: best.target.clone(), fov: best.fov, focus: best.focus };
}

/** the set's camera menu from the layout (what KitchenSet.cameras returns), as CamPoses */
export function layoutCams(portrait: boolean): Record<string, CamPose> {
  const out: Record<string, CamPose> = {};
  for (const [k, v] of Object.entries(CAMERAS)) {
    const c = (v as Record<'land' | 'port', { pos: [number, number, number]; target: [number, number, number]; fov: number; focus: number }>)[portrait ? 'port' : 'land'];
    out[k] = { pos: V(...c.pos), target: V(...c.target), fov: c.fov, focus: c.focus };
  }
  return out;
}

/**
 * the camera of a scene's first frame (t = 0), exactly as this look places it: for a look that cuts or
 * pushes in to the scene's opening (the overture lands on the prologue's establishing shot)
 */
export function openingCam(scene: SceneInfo, portrait: boolean, aspect: number): CamPose {
  const shot = { ...scene.director.shot(0), u: 0 };
  const wide = pickWide(scene, shot, layoutCams(portrait), aspect);
  const heads: Record<string, THREE.Vector3> = {};
  for (const id of scene.cast) {
    const h = approxHeadPure(scene, id, 0);
    if (h) heads[id] = h;
  }
  let cam = frameShot(shot, Object.keys(heads).length ? heads : { X: V(0, 1.2, 0) }, { wide, portrait, scale: HEAD, t: 0 });
  if ((shot.kind === 'establish' || shot.kind === 'wide') && !holdsWide(scene.id, portrait ? 'port' : 'land', beforeRetime(scene.timing, shot.t0))) cam = followAim(scene, shot, cam, 0, aspect, wide);
  keepInRoom(cam);
  return cam;
}

/** a StageFrame for another time inside the same shot (for a shot's plan) */
function frameAtT(f: StageFrame, t: number): StageFrame {
  const sc = f.scene;
  const cues: StageFrame['cues'] = {};
  for (const id of Object.keys(f.cues)) cues[id] = sc.director.actor(id, t);
  const sh = f.shot;
  return { ...f, t, frameT: t, state: sc.blocking.at(t), cues, clock: sc.clock0 + t / 3600, shot: { ...sh, u: sh.t1 > sh.t0 ? (t - sh.t0) / (sh.t1 - sh.t0) : 0 } };
}

const ss01 = (u: number) => smooth01(u);
function smooth01(u: number) {
  return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
}

function camOf(c: CamPose, aspect: number) {
  const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.05, 100);
  cam.position.copy(c.pos);
  cam.lookAt(c.target);
  cam.updateMatrixWorld(true);
  return cam;
}

/**
 * the point between the eyes on the face's surface (world): where the eye-line reads in the frame, as qa.ts's
 * facePoints puts the eyes. The eyeballs' centres (eyeWorld) sit a few cm behind it, so a bowed head carried the
 * visible eyes 2 cm lower than eyeWorld said (01's close of Felix at 16.75: 57% against 54%)
 */
function eyeFront(c: ToyCharacter) {
  c.headGroup.updateWorldMatrix(true, false);
  const E = FACE[c.id].eye;
  return V(0, c.anchors.eyeL[1], c.anchors.eyeL[2] + E.r * (1 - E.proud) + 0.004).applyMatrix4(c.headGroup.matrixWorld);
}

/**
 * the camera tilted down just enough that `eye` (world) sits no lower in the frame than EYE_BAND's tanh knee puts it:
 * under the knee the camera is returned as it was
 */
/** a world point's height in a camera's frame, from the top, as a share of it */
function eyeV(c: CamPose, p: THREE.Vector3, aspect: number) {
  const e = p.clone().applyMatrix4(camOf(c, aspect).matrixWorldInverse);
  return 0.5 - e.y / -e.z / Math.tan((c.fov * Math.PI) / 360) / 2;
}
function eyeBand(c: CamPose, eye: THREE.Vector3, aspect: number, P: boolean): CamPose {
  const [k0, k1] = P ? EYE_BAND.port : EYE_BAND.land;
  const cam = camOf(c, aspect);
  const e = eye.clone().applyMatrix4(cam.matrixWorldInverse);
  if (e.z > -0.05) return c;
  const tanV = Math.tan((c.fov * Math.PI) / 360);
  // (v: the eyes' height from the frame's top, as a share of it)
  const v = 0.5 - e.y / -e.z / tanV / 2;
  if (v <= k0) return c;
  const v2 = k0 + (k1 - k0) * Math.tanh((v - k0) / (k1 - k0));
  const tilt = Math.atan((0.5 - v2) * 2 * tanV) - Math.atan((0.5 - v) * 2 * tanV);
  const right = V().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
  const d = c.target.clone().sub(c.pos).applyAxisAngle(right, -tilt);
  return { ...c, target: c.pos.clone().add(d) };
}

/** R3_PULL: `c` stepped back along its axis, `m` times as far from `a`'s plane, on a lens `m` times longer (a's size kept) */
function pullBack(c: CamPose, a: THREE.Vector3, m: number): CamPose {
  const d = c.target.clone().sub(c.pos);
  const dir = d.clone().normalize();
  const D = Math.max(0.2, a.clone().sub(c.pos).dot(dir));
  const pos = c.pos.clone().addScaledVector(dir, -D * (m - 1));
  return { pos, target: pos.clone().add(d), fov: (Math.atan(Math.tan((c.fov * Math.PI) / 360) / m) * 360) / Math.PI, focus: c.focus + D * (m - 1) };
}
/** R3_FRAME: `c` on a lens `zoom` times longer, tilted down until `eye` sits R3_FRAME.eyes from the frame's top (never up) */
function r3Frame(c: CamPose, eye: THREE.Vector3, crown: THREE.Vector3 | undefined, aspect: number, P: boolean, zoom: number, eyesAt?: number, knot = false): CamPose {
  const tanV = Math.tan((c.fov * Math.PI) / 360) / zoom;
  const out: CamPose = { ...c, fov: (Math.atan(tanV) * 360) / Math.PI };
  const cam = camOf(out, aspect);
  const e = eye.clone().applyMatrix4(cam.matrixWorldInverse);
  if (e.z > -0.05) return out;
  const v = 0.5 - e.y / -e.z / tanV / 2;
  let rise = Math.min(eyesAt !== undefined ? R3_PULL.read.tilt : R3_FRAME.max, v - (eyesAt ?? (P ? R3_FRAME.eyes.port : R3_FRAME.eyes.land)));
  if (crown) {
    const k = crown.clone().applyMatrix4(cam.matrixWorldInverse);
    if (k.z < -0.05) rise = Math.min(rise, 0.5 - k.y / -k.z / tanV / 2 - (P ? R3_FRAME.head.port : R3_FRAME.head.land));
  }
  // (a top-knot: the frame may tilt up for it, the eyes no lower than R3_FRAME.knot.eyes)
  if (knot) rise = Math.max(rise, Math.min(0, v - R3_FRAME.knot.eyes), -R3_FRAME.max);
  if (knot ? Math.abs(rise) < 1e-4 : !(rise > 0)) return out;
  // (the tilt that takes the eyes from v to v - rise)
  const tilt = Math.atan((0.5 - (v - rise)) * 2 * tanV) - Math.atan((0.5 - v) * 2 * tanV);
  const right = V().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
  const d = out.target.clone().sub(out.pos).applyAxisAngle(right, -tilt);
  return { ...out, target: out.pos.clone().add(d) };
}

/**
 * a prop held by the other is in the frame: any part of it at all costs `base` (a small bright wedge of a sandwich or
 * a spoon at the edge of a single reads as clutter, however little of it shows), plus the share of it inside; counted
 * out to `edge` of the half-frame (the lens's bloom and the motion carry a sliver in)
 */
const INTRUDE = { base: 1.0, edge: 1.08 };
/** an over-the-shoulder looks past the other, so what they hold may show: only the share of it inside counts */
const INTRUDE_OTS = { base: 0, edge: 1.04 };
/** how much of the blockers is in the frame: any of each one in it (base), plus the share of its points inside */
function intrusion(c: CamPose, blockers: Blocker[], aspect: number, only?: string, wt = INTRUDE) {
  if (!blockers.length) return 0;
  const inv = camOf(c, aspect).matrixWorldInverse;
  const tanV = Math.tan((c.fov * Math.PI) / 360);
  const tanH = tanV * aspect;
  let bad = 0;
  for (const bl of blockers) {
    if (only && bl.by !== only) continue;
    let n = 0;
    for (const w of bl.pts) {
      const v = w.clone().applyMatrix4(inv);
      const d = -v.z;
      if (d < 0.02) continue;
      if (Math.abs(v.x / d / tanH) < wt.edge && Math.abs(v.y / d / tanV) < wt.edge) n++;
    }
    if (n > 0) bad += wt.base + n / bl.pts.length;
  }
  return bad;
}

const clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** a single's swing at time t: the plan's keys eased between (a slow pan), or its one angle */
function swingAt(adj: { ang: number; keys?: { t: number; ang: number }[] }, t: number) {
  const k = adj.keys;
  if (!k || !k.length) return adj.ang;
  if (t <= k[0].t) return k[0].ang;
  for (let i = 1; i < k.length; i++)
    if (t <= k[i].t) {
      const u = (t - k[i - 1].t) / (k[i].t - k[i - 1].t);
      return k[i - 1].ang + (k[i].ang - k[i - 1].ang) * u * u * (3 - 2 * u);
    }
  return k[k.length - 1].ang;
}

/** a camera turned round a vertical axis through `pivot` */
function swingAbout(c: CamPose, pivot: THREE.Vector3, ang: number): CamPose {
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ang);
  const pos = c.pos.clone().sub(pivot).applyQuaternion(q).add(pivot);
  const target = c.target.clone().sub(pivot).applyQuaternion(q).add(pivot);
  return { pos, target, fov: c.fov, focus: c.focus };
}

/** the camera stays on the master's side of the eye-line a–b (the 180° rule) */
function onWideSide(a: THREE.Vector3, b: THREE.Vector3, pos: THREE.Vector3, widePos: THREE.Vector3) {
  const n = sideOf(a, b, widePos);
  return pos.clone().sub(a.clone().add(b).multiplyScalar(0.5)).setY(0).dot(n) > 0;
}

/**
 * a single swung round its subject by ang, raised by dy (still aimed at the subject), then dollied in to k
 * of its distance (the lens widens to hold the size), then tightened to z round the face
 */
function adjustCam(c: CamPose, pivot: THREE.Vector3, ang: number, k: number, dy: number, lead = 1, other?: THREE.Vector3, aspect = 16 / 9, z = 1, crownAt?: THREE.Vector3): CamPose {
  const s = ang ? swingAbout(c, pivot, ang) : { pos: c.pos.clone(), target: c.target.clone(), fov: c.fov, focus: c.focus };
  s.pos.y += dy;
  // giving up lead room: the aim comes back toward the face (camera.ts leads it by 0.35 heads toward the other in
  // landscape), so the frame's edge nearest the other moves away from what they hold
  if (lead < 1 && other && aspect > 1) {
    const toOther = other.clone().sub(pivot).setY(0).normalize();
    s.target.addScaledVector(toOther, HEAD * 0.35 * (lead - 1));
  }
  if (k !== 1) {
    s.pos.lerp(s.target, 1 - k);
    s.fov = (Math.atan(Math.tan((s.fov * Math.PI) / 360) / k) * 360) / Math.PI;
    s.focus *= k;
  }
  // tightening: the lens narrows to z and the aim comes toward the crown by as much (at the face's depth the aim
  // and the head are nearly level), so the crown keeps its place in the frame (its headroom) and the face grows
  // by 1/z while the other edges come in
  if (z !== 1) {
    const crown = V(pivot.x, crownAt ? crownAt.y : pivot.y + HEAD * TIGHT_UP, pivot.z);
    s.target.sub(crown).multiplyScalar(z).add(crown);
    s.fov = (Math.atan(Math.tan((s.fov * Math.PI) / 360) * z) * 360) / Math.PI;
  }
  return s;
}

/** how far a camera sees the subject's face turned away from it (0 = frontal, π/2 = profile) */
function profileOf(c: CamPose, a: THREE.Vector3, face: THREE.Vector3) {
  const toCam = c.pos.clone().sub(a).setY(0).normalize();
  return Math.acos(Math.max(-1, Math.min(1, toCam.dot(face))));
}

/**
 * how much the other actor (head, and shoulders below it) covers the subject's face from a camera: 0 clear, up
 * to ~1 when squarely in front of it (angular overlap of their discs)
 */
function occlusion(c: CamPose, a: THREE.Vector3, b?: THREE.Vector3) {
  if (!b) return 0;
  const da = a.distanceTo(c.pos);
  const ta = a.clone().sub(c.pos).normalize();
  let worst = 0;
  for (const [p, r] of [
    [b, 0.24],
    [b.clone().add(V(0, -0.42, 0)), 0.26],
  ] as [THREE.Vector3, number][]) {
    const db = p.distanceTo(c.pos);
    if (db >= da) continue;
    const ang = ta.angleTo(p.clone().sub(c.pos).normalize());
    const need = Math.atan(0.2 / da) + Math.atan(r / Math.max(0.05, db));
    if (ang < need) worst = Math.max(worst, (need - ang) / need);
  }
  return worst;
}

/**
 * the front door's leaf standing open in front of the subject's face: the share of LEAF_PTS round the head whose line
 * from the lens runs through the leaf (a camera across the line from the master stood behind 10's half-open door)
 */
const LEAF_BOX = new THREE.Box3(V(...OPENINGS.door.leaf[0]), V(...OPENINGS.door.leaf[1]));
const LEAF_PTS = [V(0, 0, 0), V(0.1, 0, 0), V(-0.1, 0, 0), V(0, 0.1, 0), V(0, -0.1, 0)];
const leafRay = new THREE.Ray();
const leafHit = V();
function leafCover(c: CamPose, a: THREE.Vector3, leaf: THREE.Matrix4 | null | undefined) {
  if (!leaf) return 0;
  const o = c.pos.clone().applyMatrix4(leaf);
  let n = 0;
  for (const d of LEAF_PTS) {
    const p = a.clone().add(d).applyMatrix4(leaf);
    const len = p.distanceTo(o);
    leafRay.set(o, p.clone().sub(o).normalize());
    if (leafRay.intersectBox(LEAF_BOX, leafHit) && leafHit.distanceTo(o) < len) n++;
  }
  return n / LEAF_PTS.length;
}
/** the open leaf filling the frame from close: the share of a coarse ray grid meeting it within LEAF_FG.near of the lens */
const LEAF_FG = { near: 1.1, w: 12, gx: 8, gy: 5 };
function leafFrame(c: CamPose, aspect: number, leaf: THREE.Matrix4 | null | undefined) {
  if (!leaf) return 0;
  const o = c.pos.clone().applyMatrix4(leaf);
  if (LEAF_BOX.distanceToPoint(o) > LEAF_FG.near) return 0;
  const q = camOf(c, aspect).quaternion;
  const rot = new THREE.Quaternion().setFromRotationMatrix(leaf);
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  let n = 0;
  for (let j = 0; j < LEAF_FG.gy; j++)
    for (let i = 0; i < LEAF_FG.gx; i++) {
      const u = ((i + 0.5) / LEAF_FG.gx) * 2 - 1, v = ((j + 0.5) / LEAF_FG.gy) * 2 - 1;
      leafRay.set(o, V(u * tanH, v * tanV, -1).normalize().applyQuaternion(q).applyQuaternion(rot));
      if (leafRay.intersectBox(LEAF_BOX, leafHit) && leafHit.distanceTo(o) < LEAF_FG.near) n++;
    }
  return n / (LEAF_FG.gx * LEAF_FG.gy);
}
const leafAt = (scene: SceneInfo, t: number) => {
  const u = openness(scene.blocking.at(t), 'door');
  return u > 0.02 ? leafMatrix('door', u).invert() : null;
};
/** how much of the frame's width the other actor's head takes, beyond a soft sliver at the edge (0 = fine) */
function otherInFrame(c: CamPose, b: THREE.Vector3 | undefined, aspect: number) {
  if (!b) return 0;
  const inv = camOf(c, aspect).matrixWorldInverse;
  const v = b.clone().applyMatrix4(inv);
  const d = -v.z;
  if (d < 0.05) return 0;
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  const x = v.x / d / tanH, y = v.y / d / tanV;
  const r = 0.26 / d / tanH, ry = 0.26 / d / tanV;
  // (a head near the lens can sit below or beside the frame and still fill a corner of it: its disc, not its centre)
  const wy = Math.max(0, Math.min(1, y + ry) - Math.max(-1, y - ry)) / (2 * ry);
  const w = (Math.max(0, Math.min(1, x + r) - Math.max(-1, x - r)) / 2) * Math.min(1, wy * 1.5);
  return Math.max(0, w - SINGLE_SLIVER);
}

/**
 * a single or close-up whose best plan still has the other actor on more than `share` of the frame, and never less
 * than `hold` of it all through the shot (they can't be cleared: they're there the whole shot), plays as an
 * over-the-shoulder over them (ShotPlan.asOts). The share as the QA's other-in-single counts it: rays through a
 * gx×gy grid that meet the other's body before the subject (10's Okafor singles: 17-22% and 22-26% at the plan's
 * samples, the QA's 22% and 28%; 10's Felix single at 29.4 s, 6-13%, stays a single)
 */
const OTHER_OTS = { share: 0.2, hold: 0.15, gx: 16, gy: 9 };
/** the kind a shot plays as on its plan (a portrait two-shot as an over-the-shoulder, an over-the-shoulder with no place
 * to stand as a single, a single that can't clear the other as an over-the-shoulder) */
function playedKind(kind: string, plan: ShotPlan) {
  const k0 = plan.twoAs && kind === 'two' ? 'ots' : kind;
  return plan.asSingle && k0 === 'ots' ? 'single' : plan.asOts && (k0 === 'single' || k0 === 'close') ? 'ots' : k0;
}
/** a capsule (a sphere when p0 = p1): the other actor's body as the QA's solids have it (qa.ts castSolids) */
type Capsule = { p0: THREE.Vector3; p1: THREE.Vector3; r: number };
function otherRayShare(c: CamPose, body: Capsule[], a: THREE.Vector3, aspect: number) {
  const cam = camOf(c, aspect);
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  const fwd = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2).negate();
  // (nearer than the subject: the QA counts the ray's first hit)
  const da = a.distanceTo(c.pos);
  let n = 0;
  const d = V();
  for (let j = 0; j < OTHER_OTS.gy; j++)
    for (let i = 0; i < OTHER_OTS.gx; i++) {
      const u = (((i + 0.5) / OTHER_OTS.gx) * 2 - 1) * tanH, w = (((j + 0.5) / OTHER_OTS.gy) * 2 - 1) * tanV;
      d.copy(fwd).addScaledVector(right, u).addScaledVector(up, w).normalize();
      if (body.some((k) => rayCapsule(c.pos, d, da, k))) n++;
    }
  return n / (OTHER_OTS.gx * OTHER_OTS.gy);
}
/** whether the ray o + d·t, t in [0.02, tMax], passes within the capsule's radius of its segment */
const capE = V(), capW = V(), capQ = V(), capR = V();
function rayCapsule(o: THREE.Vector3, d: THREE.Vector3, tMax: number, k: Capsule) {
  // (closest points of the ray's segment and the capsule's: the standard segment-segment solution)
  const e = capE.subVectors(k.p1, k.p0), w0 = capW.subVectors(o, k.p0);
  const B = d.dot(e), C = e.dot(e), D = d.dot(w0), E = e.dot(w0);
  const den = C - B * B;
  let t: number;
  if (C < 1e-9) t = -D;
  else if (den < 1e-9) t = 0.02;
  else {
    t = (B * E - C * D) / den;
    const sK = (E - B * D) / den;
    if (sK < 0 || sK > 1) t = B * Math.min(1, Math.max(0, sK)) - D;
  }
  t = Math.min(tMax, Math.max(0.02, t));
  const sK = C < 1e-9 ? 0 : Math.min(1, Math.max(0, (E + B * t) / C));
  return capQ.copy(o).addScaledVector(d, t).distanceTo(capR.copy(k.p0).addScaledVector(e, sK)) < k.r;
}
/**
 * a lens nearer the other actor's body than `gap` (m) is against their back or shoulder: the frame fills with them
 * (14's portrait single on Felix stood 0.34 m from June's head at her chest's height, her cardigan on the whole frame)
 */
const CAM_BODY = { gap: 0.45, w: 20 };
function bodyCost(p: THREE.Vector3, body?: Capsule[]) {
  if (!body) return 0;
  return CAM_BODY.w * Math.max(0, CAM_BODY.gap - bodyGap(p, body));
}
/** the nearest the lens comes to a body's surface (m) */
function bodyGap(p: THREE.Vector3, body: Capsule[]) {
  let m = Infinity;
  for (const k of body) {
    const e = capE.subVectors(k.p1, k.p0), C = e.dot(e);
    const sK = C < 1e-9 ? 0 : Math.min(1, Math.max(0, capW.subVectors(p, k.p0).dot(e) / C));
    m = Math.min(m, p.distanceTo(capR.copy(k.p0).addScaledVector(e, sK)) - k.r);
  }
  return m;
}
/** a subject's head in the frame: its angular radius over the half-height of the lens */
function headSize(c: CamPose, a: THREE.Vector3) {
  return Math.atan(0.2 / Math.max(0.2, a.distanceTo(c.pos))) / ((c.fov * Math.PI) / 360);
}
/** the open leaf on the frame before the subject: the share of the QA's ray grid meeting it nearer than them */
function leafShare(c: CamPose, aspect: number, a: THREE.Vector3, leaf: THREE.Matrix4 | null | undefined) {
  if (!leaf) return 0;
  const o = c.pos.clone().applyMatrix4(leaf);
  const q = camOf(c, aspect).quaternion;
  const rot = new THREE.Quaternion().setFromRotationMatrix(leaf);
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  const da = a.distanceTo(c.pos);
  let n = 0;
  for (let j = 0; j < OTHER_OTS.gy; j++)
    for (let i = 0; i < OTHER_OTS.gx; i++) {
      const u = ((i + 0.5) / OTHER_OTS.gx) * 2 - 1, v = ((j + 0.5) / OTHER_OTS.gy) * 2 - 1;
      leafRay.set(o, V(u * tanH, v * tanV, -1).normalize().applyQuaternion(q).applyQuaternion(rot));
      if (leafRay.intersectBox(LEAF_BOX, leafHit) && leafHit.distanceTo(o) < da) n++;
    }
  return n / (OTHER_OTS.gx * OTHER_OTS.gy);
}

/**
 * a single turned over the other actor (OTHER_OTS): the over-the-shoulder the director asked for. Their shoulder and the
 * back of their head a soft foreground of `fg` of the frame, never nearer the lens than `gap` (m); the subject's head
 * on the third away from them (`third` of the half-width out), as big as the single had it, the face clear (no leaf,
 * no prop, no other's head over it, `leaf`: at most this share of the frame the open door's leaf), on the master's side
 * of the line. Searched over the lens (`lens`), the distance behind the other (D), the swing (th) and the height (hk).
 */
const AS_OTS = { fg: [0.14, 0.24] as [number, number], gap: 0.45, third: { land: 1 / 3, port: 0.12 }, lens: { land: [17, 20, 23, 26, 30], port: [30, 35, 40] }, D: [0.35, 0.5, 0.65, 0.8, 1.0, 1.25, 1.5, 1.8], leaf: 0.04, maxErr: 3 };
function bestAsOts(samples: PlanSample[], widePos: THREE.Vector3, P: boolean, aspect: number, size: number) {
  const third = P ? AS_OTS.third.port : AS_OTS.third.land;
  const [lo, hi] = AS_OTS.fg;
  const mid = (lo + hi) / 2;
  const score = (D: number, th: number, hk: number, fov: number, fine: boolean) => {
    let err = 0.2 * hk;
    for (const s of samples) {
      if (!s.b || !s.body) continue;
      const c = otsPose(s.a, s.b, widePos, P, D, th, hk, s.shot, fov, third);
      if (!clearOf(c.pos, s.b) || !camClearAt(c.pos, s.a, s.leaf)) return Infinity;
      const gap = bodyGap(c.pos, s.body);
      if (gap < AS_OTS.gap) err += 10 * (AS_OTS.gap - gap);
      const prof = profileOf(c, s.a, s.face);
      err += 0.3 * prof + 4 * Math.max(0, prof - FACE_MAX);
      err += 2 * Math.abs(Math.log(headSize(c, s.a) / Math.max(1e-3, size)));
      err += 4 * occlusion(c, s.a, s.b) + 6 * faceCover(c, s.a, s.cover) + HELD_COVER.w * heldCover(c, s) + 6 * leafCover(c, s.a, s.leaf) + LEAF_FG.w * leafFrame(c, aspect, s.leaf) + 6 * Math.max(0, leafShare(c, aspect, s.a, s.leaf) - AS_OTS.leaf);
      err += 3 * intrusion(c, s.blockers, aspect, undefined, INTRUDE_OTS);
      if (!fine) continue;
      const fg = otherRayShare(c, s.body, s.a, aspect);
      err += 20 * (Math.max(0, lo - fg) + Math.max(0, fg - hi)) + 5 * Math.abs(fg - mid);
    }
    return err / Math.max(1, samples.length);
  };
  // (coarse: everything but the foreground's share; then the share over the best few)
  const cand: { D: number; th: number; hk: number; fov: number; e: number }[] = [];
  for (const fov of P ? AS_OTS.lens.port : AS_OTS.lens.land)
    for (const D of AS_OTS.D)
      for (const hk of [0, 0.35, 0.7])
        for (let th = 0.08; th <= 1.0; th += 0.04) {
          const e = score(D, th, hk, fov, false);
          if (e < Infinity) cand.push({ D, th, hk, fov, e });
        }
  cand.sort((x, y) => x.e - y.e);
  let best = { D: 0, th: 0, hk: 0, fov: 0, third, err: Infinity, ok: false, fg: 0 };
  const fine: { k: (typeof cand)[number]; e: number }[] = [];
  const t0 = performance.now();
  for (const k of cand.slice(0, 500)) {
    const e = score(k.D, k.th, k.hk, k.fov, true);
    fine.push({ k, e });
    if (e < best.err) best = { ...k, third, err: e, ok: false, fg: 0 };
  }
  // (then the swing to a hundredth: in a doorway the other's shoulder is on one side and the open leaf on the other,
  // 0.08 rad between them: 10's Okafor, Felix 23% → 15% of the frame as the leaf comes in from 0 to 19%)
  if (best.err < Infinity) {
    const b0 = best;
    for (let th = b0.th - 0.04; th <= b0.th + 0.04 + 1e-9; th += 0.01) {
      const e = score(b0.D, th, b0.hk, b0.fov, true);
      if (e < best.err) best = { ...b0, th, err: e };
    }
  }
  if (DEBUG_CAM) console.warn(`[toy-asots-top] ${fine.sort((x, y) => x.e - y.e).slice(0, 6).map((x) => `D${x.k.D} th${x.k.th.toFixed(2)} hk${x.k.hk} fov${x.k.fov} coarse ${x.k.e.toFixed(2)} fine ${x.e.toFixed(2)}`).join(' | ')} (of ${cand.length}; ${(performance.now() - t0).toFixed(0)} ms); th ${best.th.toFixed(2)}`);
  if (best.err < Infinity) {
    const fgs = samples.filter((s) => s.b && s.body).map((s) => otherRayShare(otsPose(s.a, s.b!, widePos, P, best.D, best.th, best.hk, s.shot, best.fov, third), s.body!, s.a, aspect));
    best.fg = fgs.reduce((x, y) => x + y, 0) / Math.max(1, fgs.length);
    best.ok = best.err <= AS_OTS.maxErr && best.fg >= lo * 0.7 && best.fg <= hi * 1.2;
  }
  return best;
}

/** how much of a prop stands in front of the subject's face from a camera (share of its points inside the face's disc) */
function faceCover(c: CamPose, a: THREE.Vector3, pts: THREE.Vector3[]) {
  if (!pts.length) return 0;
  const da = a.distanceTo(c.pos);
  const ta = a.clone().sub(c.pos).normalize();
  const lim = Math.atan(0.2 / da);
  let n = 0;
  for (const p of pts) {
    const d = p.distanceTo(c.pos);
    if (d >= da - 0.05) continue;
    if (ta.angleTo(p.clone().sub(c.pos).normalize()) < lim) n++;
  }
  return Math.min(1, (n / pts.length) * 6);
}

/**
 * what the subject holds in front of their own face (a letter read while talking: 17's Felix at 35.6 s, "And every year
 * it pays more", the page over his mouth): the share of the face's points (eyes, nose, mouth, chin) whose line to the
 * lens passes through a held prop's box, paid `w` per sample in the plans' searches
 */
const HELD_COVER = { w: 8 };
const hcRay = new THREE.Ray();
const hcHit = V();
function heldCover(c: CamPose, s: { held?: { inv: THREE.Matrix4; box: THREE.Box3 }[]; facePts?: THREE.Vector3[] }) {
  if (!s.held?.length || !s.facePts?.length) return 0;
  let n = 0;
  for (const p of s.facePts) {
    let hit = false;
    for (const h of s.held) {
      const o = c.pos.clone().applyMatrix4(h.inv), q = p.clone().applyMatrix4(h.inv);
      hcRay.origin.copy(o);
      hcRay.direction.copy(q).sub(o).normalize();
      if (hcRay.intersectBox(h.box, hcHit) && hcHit.distanceTo(o) < q.distanceTo(o) - 1e-3) { hit = true; break; }
    }
    if (hit) n++;
  }
  return n / s.facePts.length;
}

/**
 * a hard-edged background shape whose edge touches the subject's head outline, crown and sides, within a few px at the
 * release's size: a tangent (the corner plant's leaf sat on Felix's head like a hat at the window, 18 at 12.75 and 36.52,
 * 18~enforce at 8.88, the clock's rim at his hair). The shapes: the plant's leaves, the clock, the furniture (SOLIDS but
 * the chairs, the plant's own box, the table and the box on the floor), the window's opening, mullions and transom, the
 * hall doorway. Rays through a ring round the head's outline (an ellipse round the head: out to the crown, `side` of
 * that across) at `ring` angles over `arc` rad either side of the crown, at `px[0]` and `px[1]` px past the outline (on
 * a 1920 px long side), each read
 * for the first shape behind the head's front (`depth` m before its centre: the plant's leaves stand level with Felix at
 * the window): a different one at the two radii is an edge in the band; a shape seen past the
 * outline over at most `run` neighbouring angles, the wall either side, pokes out from behind the head (a leaf's tip at
 * the crown). Where the single's or close's chosen adjust (bestAdjust, which also frames an OTS played as a single) has
 * one, it is searched again near it (the swing within `nudge.ang` rad, the rise within `nudge.dy` m) for the least cost
 * with `w` per share of the ring's angles (in the frame): every angle a shape pokes out at, and edges in the band past
 * `ok` (a straight edge passing behind the head crosses the ring at two angles of 13: not a tangent). Plans with none
 * keep their framing
 */
const TANGENT = { px: [1.5, 8], arc: 1.3, ring: 13, w: 4, ref: 1920, run: 5, ok: 0.16, depth: 0.15, side: 0.8, hair: 0.02, nudge: { ang: 0.5, dy: 0.4 } };
type TShape = { kind: 'ell'; inv: THREE.Matrix4; bound: THREE.Sphere } | { kind: 'box'; box: THREE.Box3 } | { kind: 'disc'; c: THREE.Vector3; n: THREE.Vector3; r: number };
let TSHAPES: TShape[] | null = null;
function tangentShapes(): TShape[] {
  if (TSHAPES) return TSHAPES;
  const out: TShape[] = [];
  // (the corner plant's leaves as set-room builds them: the same seeded draws, 13 leaves on their stems)
  const Pl = DRESSING.plant;
  const pr = rng(5);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + 0.3;
    const hgt = 0.6 + pr() * (Pl.h - 0.85);
    const lean = 0.18 + pr() * 0.3;
    const tip = V(Pl.x + Math.cos(a) * lean, 0.42 + hgt, Pl.z + Math.abs(Math.sin(a)) * lean * 0.9);
    const m = new THREE.Matrix4().compose(tip, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 * Math.sin(a), -a, 0.6 * Math.cos(a), 'YXZ')), V(0.15, 0.015, 0.099));
    out.push({ kind: 'ell', inv: m.clone().invert(), bound: new THREE.Sphere(tip, 0.16) });
  }
  const C = DRESSING.clock;
  out.push({ kind: 'disc', c: V(C.pos[0], C.pos[1], C.pos[2]), n: V(Math.sin(C.facing), 0, Math.cos(C.facing)), r: C.r });
  for (const o of SOLIDS) {
    if (o.name.startsWith('chair') || ['freezer-swing', 'plant', 'table', 'box'].includes(o.name)) continue;
    out.push({ kind: 'box', box: new THREE.Box3(V(o.rect[0], o.y0, o.rect[1]), V(o.rect[2], o.y1, o.rect[3])) });
  }
  const W = WINDOW, bz0 = W.glassZ - 0.02, bz1 = W.wallZ + 0.02;
  out.push({ kind: 'box', box: new THREE.Box3(V(W.x0, W.y0, bz0), V(W.x1, W.y1, bz1)) });
  for (const x of W.mullions) out.push({ kind: 'box', box: new THREE.Box3(V(x - 0.025, W.y0, bz0 - 0.03), V(x + 0.025, W.y1, bz0 + 0.03)) });
  out.push({ kind: 'box', box: new THREE.Box3(V(W.x0, W.transom - 0.025, bz0 - 0.03), V(W.x1, W.transom + 0.025, bz0 + 0.03)) });
  out.push({ kind: 'box', box: new THREE.Box3(V(DOORWAY.wallX - 0.25, 0, DOORWAY.z0), V(DOORWAY.wallX + 0.02, DOORWAY.height, DOORWAY.z1)) });
  TSHAPES = out;
  return out;
}
const tsRay = new THREE.Ray();
const tsHit = V();
const tsO = V(), tsD = V();
/** the nearest tangent shape the ray meets beyond `tmin` (m): its index, or -1 */
function tangentHit(o: THREE.Vector3, d: THREE.Vector3, tmin: number) {
  let best = -1, bt = Infinity;
  const shapes = tangentShapes();
  for (let i = 0; i < shapes.length; i++) {
    const sh = shapes[i];
    let t = Infinity;
    if (sh.kind === 'box') {
      tsRay.origin.copy(o);
      tsRay.direction.copy(d);
      if (tsRay.intersectBox(sh.box, tsHit)) t = tsHit.distanceTo(o);
    } else if (sh.kind === 'disc') {
      const dn = d.dot(sh.n);
      if (Math.abs(dn) > 1e-6) {
        const tt = sh.c.clone().sub(o).dot(sh.n) / dn;
        if (tt > 0 && o.clone().addScaledVector(d, tt).distanceTo(sh.c) < sh.r) t = tt;
      }
    } else {
      tsRay.origin.copy(o);
      tsRay.direction.copy(d);
      if (!tsRay.intersectsSphere(sh.bound)) continue;
      tsO.copy(o).applyMatrix4(sh.inv);
      tsD.copy(o).add(d).applyMatrix4(sh.inv).sub(tsO);
      const A = tsD.dot(tsD), B = 2 * tsO.dot(tsD), Cc = tsO.dot(tsO) - 1, disc = B * B - 4 * A * Cc;
      if (disc >= 0) {
        const t0 = (-B - Math.sqrt(disc)) / (2 * A);
        if (t0 > 0) t = t0;
      }
    }
    if (t > tmin && t < bt) {
      bt = t;
      best = i;
    }
  }
  return best;
}
/** TANGENT: the share of the head outline's ring (in the frame) where a background shape's edge touches it */
function tangentShare(c: CamPose, a: THREE.Vector3, crown: THREE.Vector3 | undefined, aspect: number, log = false, skull?: { c: THREE.Vector3; rx: number }) {
  if (!crown) return 0;
  const cam = camOf(c, aspect);
  const W = aspect >= 1 ? TANGENT.ref : TANGENT.ref * aspect, H = aspect >= 1 ? TANGENT.ref / aspect : TANGENT.ref;
  // (the outline: an ellipse round the cranium's centre, up to the crown with its hair or bun, across its half-width
  // with the hair; without the cranium, round the head point, `side` of the crown's height across)
  const h = (skull ? skull.c : a).clone().project(cam);
  if (h.z >= 1 || Math.abs(h.x) > 1.2 || Math.abs(h.y) > 1.2) return 0;
  const tp = crown.clone().project(cam);
  const R = Math.hypot(((tp.x - h.x) * W) / 2, ((tp.y - h.y) * H) / 2);
  if (R < 4) return 0;
  let Rx = R * TANGENT.side;
  if (skull) {
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const sp = skull.c.clone().addScaledVector(right, skull.rx).project(cam);
    Rx = Math.hypot(((sp.x - h.x) * W) / 2, ((sp.y - h.y) * H) / 2);
  }
  const da = a.distanceTo(c.pos);
  // (each angle's shape just past the outline and a little further: null off the frame)
  const ring: ([number, number] | null)[] = [];
  for (let i = 0; i < TANGENT.ring; i++) {
    const th = -TANGENT.arc + (2 * TANGENT.arc * i) / (TANGENT.ring - 1);
    const ids: number[] = [];
    for (const px of TANGENT.px) {
      // (the outline an ellipse: the crown's height up, `side` of it across, where the cranium is narrower than the
      // crown with its hair or bun is tall)
      const x = h.x + ((Math.sin(th) * (Rx + px)) / W) * 2, y = h.y + ((Math.cos(th) * (R + px)) / H) * 2;
      if (Math.abs(x) > 1 || Math.abs(y) > 1) break;
      const d = V(x, y, 0.5).unproject(cam).sub(cam.position).normalize();
      ids.push(tangentHit(cam.position, d, da - TANGENT.depth));
    }
    ring.push(ids.length === 2 ? [ids[0], ids[1]] : null);
  }
  const edge = ring.map((r) => !!r && r[0] !== r[1]);
  const poke = ring.map(() => false);
  // (a short run of one shape at the outline with something else either side: it pokes out from behind the head)
  for (let i = 0; i < ring.length; ) {
    const id = ring[i]?.[0];
    let j = i;
    while (j < ring.length && ring[j] && ring[j]![0] === id) j++;
    if (id !== undefined && id >= 0 && j > i && j - i <= TANGENT.run && i > 0 && j < ring.length && ring[i - 1] && ring[j]) for (let k = i; k < j; k++) poke[k] = true;
    i = Math.max(j, i + 1);
  }
  const n = ring.filter(Boolean).length;
  if (log) console.warn(`[toy-tangent-ring] R ${R.toFixed(1)} px ${ring.map((r, i) => (r ? `${r[0]}/${r[1]}${poke[i] ? '^' : edge[i] ? '*' : ''}` : '-')).join(' ')}`);
  // (a shape poking out counts from its first angle; edges in the band only past `ok`, where more than a straight edge
  // crossing behind the head)
  const pk = poke.filter(Boolean).length, ed = edge.filter((e, i) => e && !poke[i]).length;
  return n ? pk / n + Math.max(0, ed / n - TANGENT.ok) : 0;
}

/** the camera never stands inside the other actor */
function clearOf(pos: THREE.Vector3, b?: THREE.Vector3) {
  return !b || Math.hypot(pos.x - b.x, pos.z - b.z) > 0.3 || pos.y > b.y + 0.35;
}

/**
 * the least change to a single or close-up that keeps the other's props out of it: a swing round the
 * subject (on the master's side of the eye-line, never into profile), a rise toward the other's eye-line
 * (a seated subject seen from a standing one's side looks over what they carry), a dolly in past them, and
 * last a tighter lens round the face (any of a prop at the frame's edge counts, INTRUDE.base)
 */
type Adjust = { ang: number; k: number; dy: number; lead?: number; z?: number; keys?: { t: number; ang: number }[]; lift?: number };
/**
 * LIFT: a plan's `adj.lift` (a share of the frame's height, set by hand in a pin's read-back) aims the camera that much
 * lower, so the subject sits that much higher in the frame for the whole shot. For a held close whose subject bows or
 * dips past the eye-line band's lower edge (55% from the top in 16:9, 50% in 9:16) for a second or more: CALM holds the
 * frame through a dip and EYE_BAND reads the held eyes, so the base framing has the room instead (16's close of June at
 * 40.2-41.3, the eyes 56-59%; 01's close of Felix's nod at 16.75, 57%)
 */
function liftCam(c: CamPose, lift: number): CamPose {
  const d = c.target.distanceTo(c.pos);
  const target = c.target.clone();
  target.y -= lift * 2 * d * Math.tan((c.fov * Math.PI) / 360);
  return { ...c, target };
}
function bestAdjust(samples: PlanSample[], widePos: THREE.Vector3, aspect: number, close: boolean, checks: PlanSample[] = []): Adjust {
  // (any of a prop in the frame costs INTRUDE.base spread over the samples: in all of them, the whole of it)
  const wt = { ...INTRUDE, base: INTRUDE.base / samples.length };
  const cost = (ang: number, k: number, dy: number, lead = 1, z = 1, tangent = false) => {
    let bad = 0;
    for (const s of samples) {
      const c = adjustCam(s.cam, s.a, ang, k, dy, lead, s.b, aspect, z, s.crown);
      if (s.b && !onWideSide(s.a, s.b, c.pos, widePos)) return Infinity;
      if (!clearOf(c.pos, s.b) || !camClearAt(c.pos, s.a, s.leaf)) return Infinity;
      // never past three-quarters: the lens within FACE_MAX of where the face points
      const pr = profileOf(c, s.a, s.face);
      const prof = pr - profileOf(s.cam, s.a, s.face);
      const intr = intrusion(c, s.blockers, aspect, undefined, wt);
      // (a tighter lens is for framing a prop out whole, with a margin for how it moves between the samples: one
      // that leaves some of it in only crowds the face)
      if (z < 1 && intrusion(c, s.blockers, aspect, undefined, TIGHT_CLEAR) > 0) return Infinity;
      bad += intr + 6 * occlusion(c, s.a, s.b) + 6 * faceCover(c, s.a, s.cover) + HELD_COVER.w * heldCover(c, s) + 6 * leafCover(c, s.a, s.leaf) + (4 * otherInFrame(c, s.b, aspect) + LEAF_FG.w * leafFrame(c, aspect, s.leaf) + (tangent ? TANGENT.w * tangentShare(c, s.a, s.crown, aspect, false, s.skull) : 0) + 0.3 * Math.max(0, prof) + 4 * Math.max(0, pr - FACE_MAX) + bodyCost(c.pos, s.body) + SET_NEAR.w * Math.max(0, setNear(c, aspect) - SET_NEAR.ok)) / samples.length;
    }
    if (z < 1)
      for (const s of checks) {
        const c = adjustCam(s.cam, s.a, ang, k, dy, lead, s.b, aspect, z, s.crown);
        if (intrusion(c, s.blockers, aspect, undefined, TIGHT_CLEAR) > 0) return Infinity;
      }
    return bad + 0.05 * Math.abs(ang) + 0.3 * (1 - k) + DOLLY_DEEP_COST * Math.max(0, 0.7 - k) + 0.25 * dy + 0.08 * (1 - lead) + TIGHT_COST * (1 - z);
  };
  let best: Adjust = { ang: 0, k: 1, dy: 0, lead: 1, z: 1 };
  let bestC = cost(0, 1, 0);
  if (bestC === 0 && samples.every((sm) => profileOf(sm.cam, sm.a, sm.face) <= FACE_MAX)) return best;
  for (const z of close ? TIGHT_STEPS.close : TIGHT_STEPS.single) {
    // (a tighter lens only while something still costs: under one sample's INTRUDE.base no prop shows)
    if (z < 1 && bestC < wt.base) break;
    for (const lead of aspect > 1 ? LEAD_STEPS : [1])
      for (const dy of RISE_STEPS)
        for (const k of z < 1 ? DOLLY_STEPS_TIGHT : DOLLY_STEPS)
          for (let i = 0; i * 0.04 <= MAX_SWING + 1e-6; i++)
            for (const sg of i ? [1, -1] : [1]) {
              const ang = sg * i * 0.04;
              const c = cost(ang, k, dy, lead, z);
              if (c < bestC - 1e-6) {
                bestC = c;
                best = { ang, k, dy, lead, z };
              }
            }
  }
  // a background shape touching the head's outline at the chosen framing (TANGENT): search again with it, the swing
  // within TANGENT.nudge.ang and the rise within TANGENT.nudge.dy of the plan (14's stove OTS, searched with the cost
  // throughout, swung a radian away and lost the kettle; the face's three-quarters held 18's window singles to their
  // angle, so the dolly and lens may change)
  {
    const tsh = samples.reduce((x, s) => x + tangentShare(adjustCam(s.cam, s.a, best.ang, best.k, best.dy, best.lead ?? 1, s.b, aspect, best.z ?? 1, s.crown), s.a, s.crown, aspect, false, s.skull), 0) / samples.length;
    if (tsh > 0) {
      const b0 = best;
      let bT = cost(b0.ang, b0.k, b0.dy, b0.lead, b0.z, true);
      for (const z of close ? TIGHT_STEPS.close : TIGHT_STEPS.single)
        for (const lead of aspect > 1 ? LEAD_STEPS : [1])
          for (const dy of RISE_STEPS)
            for (const k of z < 1 ? DOLLY_STEPS_TIGHT : DOLLY_STEPS)
              for (let d = -TANGENT.nudge.ang; d <= TANGENT.nudge.ang + 1e-6; d += 0.04) {
                if (Math.abs(dy - b0.dy) > TANGENT.nudge.dy + 1e-6 || Math.abs(b0.ang + d) > MAX_SWING + 1e-6) continue;
                const c = cost(b0.ang + d, k, dy, lead, z, true);
                if (c < bT - 1e-6) {
                  bT = c;
                  best = { ang: b0.ang + d, k, dy, lead, z };
                }
              }
      if (DEBUG_CAM) console.warn(`[toy-tangent-nudge] share ${tsh.toFixed(3)}: ${JSON.stringify(b0)} -> ${JSON.stringify(best)}`);
    }
  }
  // a long shot follows the face: each sampled moment's own best swing near the shot's, the change rate-limited
  // (a slow pan), interpolated in time by swingAt; a tightened one holds its angle (checked clear throughout)
  if (samples.length > 1 && (best.z ?? 1) === 1) {
    const keys = samples.map((sm) => {
      let bA = best.ang, bC = Infinity;
      for (let d = -0.6; d <= 0.6001; d += 0.04) {
        const ang = best.ang + d;
        if (Math.abs(ang) > MAX_SWING + 0.3) continue;
        const c = adjustCam(sm.cam, sm.a, ang, best.k, best.dy, best.lead ?? 1, sm.b, aspect, best.z ?? 1, sm.crown);
        if (sm.b && !onWideSide(sm.a, sm.b, c.pos, widePos)) continue;
        if (!clearOf(c.pos, sm.b) || !camClearAt(c.pos, sm.a, sm.leaf)) continue;
        const pr = profileOf(c, sm.a, sm.face);
        const cc = intrusion(c, sm.blockers, aspect) + 6 * occlusion(c, sm.a, sm.b) + 6 * faceCover(c, sm.a, sm.cover) + 4 * otherInFrame(c, sm.b, aspect) + 4 * Math.max(0, pr - FACE_MAX) + 0.08 * pr + 0.12 * Math.abs(d);
        if (cc < bC) {
          bC = cc;
          bA = ang;
        }
      }
      return { t: sm.t, ang: bA };
    });
    for (let i = 1; i < keys.length; i++) {
      const m = PAN_RATE * (keys[i].t - keys[i - 1].t);
      keys[i].ang = keys[i - 1].ang + clampN(keys[i].ang - keys[i - 1].ang, -m, m);
    }
    best.keys = keys;
  }
  if (DEBUG_CAM && ADJ_TRY !== null) {
    // (a breakdown of the cost at a given swing, the rest as chosen: &toyadjtry=<ang>)
    for (const s of samples) {
      const c = adjustCam(s.cam, s.a, ADJ_TRY, best.k, best.dy, best.lead ?? 1, s.b, aspect, best.z ?? 1, s.crown);
      const pr = profileOf(c, s.a, s.face);
      console.warn(`[toy-adjtry] ${ADJ_TRY} t ${s.t.toFixed(2)} side ${s.b ? onWideSide(s.a, s.b, c.pos, widePos) : '-'} clear ${clearOf(c.pos, s.b) && camClearAt(c.pos, s.a, s.leaf)} intr ${intrusion(c, s.blockers, aspect, undefined, wt).toFixed(3)} occl ${occlusion(c, s.a, s.b).toFixed(3)} cover ${faceCover(c, s.a, s.cover).toFixed(3)} leaf ${leafCover(c, s.a, s.leaf).toFixed(3)} other ${otherInFrame(c, s.b, aspect).toFixed(3)} leafFrame ${leafFrame(c, aspect, s.leaf).toFixed(3)} prof ${pr.toFixed(3)}`);
    }
  }
  if (DEBUG_CAM) console.warn(`[toy-adjust] ${JSON.stringify(best)} cost ${bestC.toFixed(3)} (unadjusted ${cost(0, 1, 0).toFixed(3)}) prof0 ${samples.map((s) => profileOf(s.cam, s.a, s.face).toFixed(2))} prof ${samples.map((s) => profileOf(adjustCam(s.cam, s.a, best.ang, best.k, best.dy, best.lead ?? 1, s.b, aspect, best.z ?? 1, s.crown), s.a, s.face).toFixed(2))} side ${[-0.8, -0.4, 0.4, 0.8].map((a) => samples.every((s) => !s.b || onWideSide(s.a, s.b, adjustCam(s.cam, s.a, a, 1, 0).pos, widePos)) ? 'ok' : 'x').join(',')}`);
  return best;
}

/**
 * an over-the-shoulder: the camera beside the other's shoulder (b), swung off the eye-line by th, D beyond
 * the subject (a) by the pair's distance plus D, its height from the subject's eyes toward the other's by hk
 * (seen past a standing actor, the camera stands too)
 */
function otsPose(a: THREE.Vector3, b: THREE.Vector3, widePos: THREE.Vector3, P: boolean, D: number, th: number, hk: number, shot: { push: number; u: number }, lens?: number, third?: number): CamPose {
  const ab = b.clone().sub(a).setY(0);
  const toB = ab.clone().normalize();
  const side = sideOf(a, b, widePos);
  const fov = lens ?? (P ? 40 : 30);
  const dir = toB.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th));
  const pos = a.clone().addScaledVector(dir, ab.length() + D);
  pos.y = a.y + 0.1 + hk * (b.y - a.y);
  const target = a.clone().add(V(0, -0.06, 0)).addScaledVector(side.clone().negate(), P ? 0 : 0.12);
  if (third !== undefined) {
    // (aimed so the subject's head sits `third` of the half-width out from the middle, on the side away from the
    // foreground actor: an over-the-shoulder made of a single, AS_OTS)
    const f0 = a.clone().sub(pos).setY(0).normalize();
    const r = V(-f0.z, 0, f0.x);
    const xa = b.clone().sub(pos).dot(r) > 0 ? -1 : 1;
    const al = Math.atan(third * Math.tan((fov * Math.PI) / 360) * (P ? 9 / 16 : 16 / 9));
    const f = f0.multiplyScalar(Math.cos(al)).addScaledVector(r, -xa * Math.sin(al));
    target.copy(pos).addScaledVector(f, Math.hypot(a.x - pos.x, a.z - pos.z)).setY(a.y - 0.06);
  }
  const push = shot.push * Math.min(1, shot.u);
  pos.lerp(target, 0.1 * push);
  return { pos, target, fov, focus: pos.distanceTo(a) };
}

/**
 * the over-the-shoulder's angle for the whole shot: the foreground head a soft sliver at the frame's edge
 * (its centre at ~96% of the half-width, small), and nothing it holds poking into the frame
 */
function bestOts(samples: PlanSample[], widePos: THREE.Vector3, P: boolean, aspect: number): { D: number; th: number; hk: number; clear: boolean; err: number; fgOut?: boolean } {
  let best: { D: number; th: number; hk: number; clear: boolean; err: number; fgOut?: boolean } = { D: 1.15, th: 0.4, hk: 0, clear: false, err: Infinity };
  let bestErr = Infinity;
  const fov = P ? 40 : 30;
  const tanH = Math.tan((fov * Math.PI) / 360);
  for (const hk of [0, 0.35, 0.7])
    for (const D of [0.8, 1.15, 1.5])
      for (let th = 0.12; th <= 1.2; th += 0.02) {
        let err = 0.3 * hk;
        let clear = true;
        for (const s of samples) {
          if (!s.b) continue;
          const c = otsPose(s.a, s.b, widePos, P, D, th, hk, s.shot);
          // (never inside the other actor, a wall, the kitchen units or the furniture)
          if (!clearOf(c.pos, s.b) || !camClearAt(c.pos, s.a, s.leaf)) {
            err += 50;
            clear = false;
            continue;
          }
          const v = s.b.clone().project(camOf(c, aspect));
          if (v.z > 1) {
            err += 5;
            continue;
          }
          const rb = 0.22 / Math.max(0.2, s.b.distanceTo(c.pos)) / tanH / aspect;
        // (the foreground head a SOFT sliver: small, at the edge)
          const prof = Math.max(0, profileOf(c, s.a, s.face) - 1.0);
          err += Math.abs(Math.abs(v.x) - 0.96) + Math.max(0, Math.abs(v.y) - 0.6) + Math.max(0, rb - OTS_SLIVER) * 6 + 0.02 * D + 3 * intrusion(c, s.blockers, aspect, undefined, INTRUDE_OTS)  + prof + 4 * occlusion(c, s.a, s.b) + 6 * faceCover(c, s.a, s.cover) + HELD_COVER.w * heldCover(c, s) + 6 * leafCover(c, s.a, s.leaf) + LEAF_FG.w * leafFrame(c, aspect, s.leaf) + SET_NEAR.w * Math.max(0, setNear(c, aspect) - SET_NEAR.ok);
        }
        if (err < bestErr) {
          bestErr = err;
          best = { D, th, hk, clear, err };
        }
      }
  // the best plan with the foreground head wholly outside the frame for most of the shot, and the subject's face seen
  // past three-quarters, is no over-the-shoulder (the search ran to its widest swing and sees the subject side-on): the
  // caller plays it as a single, which keeps the face to three-quarters
  {
    let out = 0, n = 0, prof = 0;
    for (const s of samples) {
      if (!s.b) continue;
      const c = otsPose(s.a, s.b, widePos, P, best.D, best.th, best.hk, s.shot);
      const v = s.b.clone().project(camOf(c, aspect));
      const rb = 0.22 / Math.max(0.2, s.b.distanceTo(c.pos)) / tanH / aspect;
      n++;
      prof += profileOf(c, s.a, s.face);
      if (v.z > 1 || Math.abs(v.x) - rb > 1) out++;
    }
    best.fgOut = n > 0 && out / n > 0.5 && prof / n > FACE_MAX;
    if (DEBUG_CAM) console.warn(`[toy-ots-fg] out ${out}/${n} profile ${(prof / Math.max(1, n)).toFixed(2)}`);
  }
  if (DEBUG_CAM) console.warn(`[toy-ots] ${JSON.stringify(best)} err ${bestErr.toFixed(3)}`);
  return best;
}

/**
 * establishing shots and wides pan (never cut) to keep every head in frame: the pan each moment needs,
 * averaged over a short window so it eases in like an operator following, from the Blocking alone (pure)
 */
/** every prop change worked by someone in a scene (who, when), once per scene */
const worked = new WeakMap<SceneInfo, { by: string; since: number }[]>();
function workedProps(scene: SceneInfo) {
  let out = worked.get(scene);
  if (out) return out;
  out = [];
  const seen = new Set<string>();
  for (let t = 0; t <= scene.timing.duration + 0.05; t += 0.05)
    for (const [name, pr] of Object.entries(scene.blocking.at(t).props)) {
      if (!pr?.by || pr.since < 0) continue;
      const k = `${name}|${pr.since}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ by: pr.by, since: pr.since });
    }
  worked.set(scene, out);
  return out;
}
/** smoothstep of x from a to b (0..1) */
const ssF = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export function followAim(scene: SceneInfo, shot: { t0: number; t1: number }, c0: CamPose, t: number, aspect: number, master: CamPose = c0): CamPose {
  const ids = scene.cast.filter((id) => CAST[id]);
  // (widened to hold everyone whole where a little is enough: wideFit)
  const fit = wideFit(scene, shot, master, aspect, ids);
  const c = fit > 1 ? { ...c0, fov: (2 * Math.atan(fit * Math.tan((c0.fov * Math.PI) / 360)) * 180) / Math.PI } : c0;
  const cam = camOf(c, aspect);
  let inv = cam.matrixWorldInverse;
  const hH = Math.atan(Math.tan((c.fov * Math.PI) / 360) * aspect);
  const lim = Math.atan(FOLLOW_MARGIN * Math.tan(hH));
  const tanH = Math.tan(hH);
  // (a pinned film plays its wides by the rules it was released with: look-approved.ts APPROVED_RULES)
  const pinned = !!APPROVED_WIDES[scene.id];
  const whole = !pinned || !!APPROVED_RULES[scene.id]?.whole;
  const nextSubject = !pinned || APPROVED_RULES[scene.id]?.next ? scene.director.shots.find((s) => Math.abs(s.t0 - shot.t1) < 1e-3)?.subject : undefined;
  // the heads' bearings at tt, and the range of pans that holds them all (lo > hi: they don't all fit); each head's
  // distance and where it's going across the frame (fx: −1 toward the left edge … 1 toward the right, 0 standing still)
  // (in a follow, `soft`: a head coming round beside the lens or going behind it fades out of the sums by `pres`, its
  // hold on the frame loosening as it goes; one that dropped out at once stepped 10's portrait pan by 0.4 rad as June
  // walked past the lens to the wall switch)
  // (`fade`: someone walking off stage fades out over the walk's end, and on over its start: one that dropped out of
  // the sums at the door stepped 10's wides as Okafor left)
  const bearings = (tt: number, soft = false, fade = true, wholeHead = false) => {
    let lo = -Infinity, hi = Infinity;
    const phis: { id: string; phi: number; r: number; fx: number; pres: number }[] = [];
    const bearing = (id: string, at: number) => {
      const h = approxHeadPure(scene, id, at);
      if (!h) return null;
      const v = h.applyMatrix4(inv);
      if (v.z > -0.3) return null;
      const phi = Math.atan2(v.x, -v.z);
      let pres = soft ? ssF(FOLLOW_FADE.z[0], FOLLOW_FADE.z[1], -v.z) * (1 - ssF(Math.min(FOLLOW_FADE.angle[0], FOLLOW_FADE.frames[0] * hH), Math.min(FOLLOW_FADE.angle[1], FOLLOW_FADE.frames[1] * hH), Math.abs(phi))) : 1;
      const w = fade ? scene.blocking.at(at).actors[id] : undefined;
      if (w && w.walkT > 0 && w.walkT < 1) {
        if (OFFSTAGE.has(w.to)) pres *= 1 - ssF(FOLLOW_FADE.exit[0], 1, w.walkT);
        if (OFFSTAGE.has(w.from)) pres *= ssF(0, FOLLOW_FADE.exit[1], w.walkT);
      }
      return pres > 0 ? { phi, r: Math.hypot(v.x, v.z), pres } : null;
    };
    const st = scene.blocking.at(tt);
    for (const id of ids) {
      const b = bearing(id, tt);
      if (!b) continue;
      // (walks only, eased in and out with the walk: the approximate head steps from the seat to the standing spot as
      // a stand-up begins, and a bearing taken across that step flipped the look room between sub-frames)
      const a = st.actors[id];
      const inWalk = a && a.walkT > 0 && a.walkT < 1 && a.u < 1 ? Math.min(ssF(0, 0.15, a.walkT), 1 - ssF(0.85, 1, a.walkT)) : 0;
      const b0 = inWalk > 0 ? bearing(id, tt - 0.1) : null, b1 = inWalk > 0 ? bearing(id, tt + 0.1) : null;
      const across = b0 && b1 ? ((b1.phi - b0.phi) / 0.2) * b.r : 0;
      const fx = inWalk * Math.sign(across) * ssF(FOLLOW_KEEP.speed[0], FOLLOW_KEEP.speed[1], Math.abs(across));
      phis.push({ id, phi: b.phi, r: b.r, fx, pres: b.pres });
      const l = (wholeHead ? Math.max(0, Math.min(lim, Math.atan(WIDE_WHOLE.edge * tanH) - Math.atan(PORTRAIT_HEAD_R / Math.max(0.5, b.r)))) : lim) + (1 - b.pres) * FOLLOW_FADE.loose;
      lo = Math.max(lo, b.phi - l);
      hi = Math.min(hi, b.phi + l);
    }
    return { lo, hi, phis };
  };
  // the pans (as [least, most]) that hold a head's centre within `band` of the half-width, the band shifted away from
  // where a walker is going so it's no further than `look` toward it
  const bandPans = (p: { phi: number; fx: number }, band: number, look: number) => {
    const a = Math.atan(band * tanH), L = Math.atan(Math.min(band, look) * tanH);
    const lowRel = p.fx < 0 ? -a + (a - L) * -p.fx : -a;
    const highRel = p.fx > 0 ? a - (a - L) * p.fx : a;
    return [p.phi - highRel, p.phi - lowRel] as const;
  };
  // the pans that keep a head and shoulders whole (FOLLOW_KEEP; the look room is the mean's, which eases it), and a
  // pan moved toward them by g (0..1)
  const keepPans = (p: { phi: number; r: number; fx: number }) => {
    const e = Math.max(0.05, FOLLOW_KEEP.edge - FOLLOW_KEEP.body / (p.r * tanH));
    return bandPans(p, e, e);
  };
  const keep = (pan: number, p: { phi: number; r: number; fx: number }, g: number) => {
    if (g <= 0) return pan;
    const [a, b] = keepPans(p);
    return pan + g * (Math.min(Math.max(pan, a), b) - pan);
  };
  // not everyone fits (a portrait frame, the two far apart): the pan between them, unless that loses them all at some
  // moment of the shot; then, for the whole shot, whoever each moment is about (FOLLOW_WHO: working a switch or a door,
  // then walking or getting up, then talking), between them only when nobody is
  // (judged from the shot's master, before its push: the same for every moment of the shot. From the pushed camera it
  // flipped mid-shot as the push crept, and 10's portrait opening swung 28° at 1.3 s)
  let follow = false;
  inv = camOf(master, aspect).matrixWorldInverse;
  for (let tt = shot.t0; tt < shot.t1 && !follow; tt += 0.25) {
    const b = bearings(tt, false, false);
    // (a whole head inside, not just its centre: 10's portrait opening held its pan between June and Okafor, everyone
    // out but half of Felix's head at the edge)
    if (b.lo > b.hi && !b.phis.some((p) => Math.abs(p.phi - (b.lo + b.hi) / 2) < hH - (FOLLOW_OLD ? 0 : Math.atan(FOLLOW_HEAD_R / Math.max(0.5, p.r))))) follow = true;
  }
  inv = cam.matrixWorldInverse;
  // the claims on a follow's frame at tt and the lead's keep (see need)
  const claims = (tt: number, phis: { id: string; phi: number; r: number; fx: number; pres: number }[]) => {
    const st = scene.blocking.at(tt);
    const ws: number[] = [];
    let sw = 0;
    for (const p of phis) {
      const a = st.actors[p.id];
      let op = 0;
      // (from the scene's list of worked props, before their moment too: the state only shows a change from its since)
      for (const e of workedProps(scene)) if (e.by === p.id) op = Math.max(op, 1 - ssF(FOLLOW_WHO.op * 0.5, FOLLOW_WHO.op, Math.abs(e.since - tt)));
      const mv = a ? Math.max(a.walkT > 0 && a.walkT < 1 ? Math.min(ssF(0, 0.15, a.walkT), 1 - ssF(0.85, 1, a.walkT)) : 0, a.postureU < 1 ? Math.min(ssF(0, 0.15, a.postureU), 1 - ssF(0.85, 1, a.postureU)) : 0) : 0;
      let talk = 0;
      for (const l of scene.timing.lines) if (l.speaker === p.id) talk = Math.max(talk, ssF(l.t0 - 0.5, l.t0 + 0.1, tt) * (1 - ssF(l.t1 + 0.1, l.t1 + 0.8, tt)));
      const nx = p.id === nextSubject ? ssF(shot.t1 - FOLLOW_NEXT.lead, shot.t1, tt) : 0;
      const w = (0.02 + (4 * op + 2 * mv + talk + FOLLOW_NEXT.w * nx) ** 2) * p.pres;
      ws.push(w);
      sw += w;
    }
    // (the most claimed, and how fully the follow is about them: 0 at half the claim or less, so only one at a time)
    let li = -1;
    for (let i = 0; i < ws.length; i++) if (li < 0 || ws[i] > ws[li]) li = i;
    return { ws, sw, lead: li >= 0 && sw > 0 ? { i: li, g: ssF(FOLLOW_KEEP.lead[0], FOLLOW_KEEP.lead[1], ws[li] / sw) } : null };
  };
  const need = (tt: number): { pan: number; lead?: { id: string; g: number } } => {
    const { lo, hi, phis } = bearings(tt, follow, true, whole && !follow);
    if (lo === -Infinity) return { pan: 0 };
    if (lo > hi && !follow) return { pan: (lo + hi) / 2 };
    if (follow) {
      const mid = (lo + hi) / 2;
      // each head's claim on the frame, eased in time (never a step: a claim that flipped between two moments jumped the
      // pan between motion-blur sub-frames, and 13's portrait opening showed two of everything): working a prop near
      // its moment, walking or getting up, talking; the pan is the claims' weighted mean of each one's own pan (its head
      // within FOLLOW_WHO.margin, a walker's with look room ahead), the most claimed kept whole (FOLLOW_KEEP)
      // the pan balances them all (FOLLOW_SOFT): each one's own pan by its share of the claim (and the master's own aim,
      // faintly: it holds the pan as the last head fades out), each head kept in the frame by its share squared (and a
      // floor: everyone stays in while they fit), the lead's head and shoulders kept whole. The least of a convex sum,
      // so it moves no faster than what it balances (the old holds between the edges' pans widened at 4× a walker's
      // pace and swung 10's portrait wide 0.33 rad in a third of a second as Okafor left)
      const { ws, sw, lead } = claims(tt, phis);
      const tot = sw + FOLLOW_FADE.base;
      let A = FOLLOW_FADE.base / tot, B = 0;
      const pens: [number, number, number][] = [];
      phis.forEach((p, i) => {
        const sh = ws[i] / tot;
        const [a, b] = bandPans(p, FOLLOW_WHO.margin, FOLLOW_KEEP.look);
        A += sh;
        B += sh * Math.min(Math.max(0, a), b);
        const l = lim + (1 - p.pres) * FOLLOW_FADE.loose;
        pens.push([p.phi - l, p.phi + l, FOLLOW_SOFT.frame * (sh * sh + FOLLOW_SOFT.floor) * p.pres]);
        const g = ssF(FOLLOW_KEEP.lead[0], FOLLOW_KEEP.lead[1], sh);
        if (g > 0) {
          const [ka, kb] = keepPans(p);
          pens.push([ka, kb, FOLLOW_SOFT.keep * g * p.pres]);
        }
      });
      const slope = (x: number) => {
        let d = A * x - B;
        for (const [a, b, k] of pens) d += k * (x > b ? x - b : x < a ? x - a : 0);
        return d;
      };
      let x0 = -1.6, x1 = 1.6;
      for (let i = 0; i < 40; i++) {
        const m = (x0 + x1) / 2;
        if (slope(m) > 0) x1 = m;
        else x0 = m;
      }
      void mid;
      const pan = (x0 + x1) / 2;
      return lead ? { pan, lead: { id: phis[lead.i].id, g: lead.g } } : { pan };
    }
    return { pan: lo > 0 ? lo : hi < 0 ? hi : 0 };
  };
  // the mean over the moments round t: ±0.6 s in 0.15 s steps; a follow ±0.8 s in 0.05 s steps (its claims hand over
  // within a twentieth of a second, and coarse steps turned a hand-over into a staircase of quick pans)
  const [K, step] = follow ? [16, 0.05] : [4, 0.15];
  let sum = 0, n = 0;
  const gs = new Map<string, number>();
  for (let k = -K; k <= K; k++) {
    const tt = Math.max(shot.t0, Math.min(shot.t1 - 0.01, t + k * step));
    const w = K + 1 - Math.abs(k);
    const r = need(tt);
    sum += r.pan * w;
    n += w;
    if (r.lead) gs.set(r.lead.id, (gs.get(r.lead.id) ?? 0) + r.lead.g * w);
  }
  let pan = sum / n;
  // (the mean lags a walker: whoever the follow is about over those moments is kept whole at t itself too, each by its
  // mean share of being the one, moved all at once so a hand-over between two never steps)
  const now = bearings(t, follow);
  if (follow) {
    let dsum = 0, gsum = 0;
    for (const p of now.phis) {
      const g = ((gs.get(p.id) ?? 0) / n) * p.pres;
      if (g <= 0) continue;
      dsum += g * (keep(pan, p, 1) - pan);
      gsum += g;
    }
    pan += dsum / Math.max(1, gsum);
  }
  if (FOLLOW_TRACE && !followTraced.has(shot.t0) && FOLLOW_TRACE[0] < shot.t1 && FOLLOW_TRACE[1] > shot.t0) {
    followTraced.add(shot.t0);
    for (let tt = Math.max(shot.t0, FOLLOW_TRACE[0]); tt <= Math.min(shot.t1, FOLLOW_TRACE[1]); tt += 0.01) {
      const b = bearings(tt, follow);
      const cl = follow ? claims(tt, b.phis) : null;
      console.warn(`[toy-ftrace] ${tt.toFixed(2)} need ${need(tt).pan.toFixed(4)} lo ${b.lo.toFixed(3)} hi ${b.hi.toFixed(3)} ${b.phis.map((p, i) => `${p.id}:${p.phi.toFixed(3)}/${p.pres.toFixed(2)}/${p.fx.toFixed(2)}/w${cl ? cl.ws[i].toFixed(2) : '-'}`).join(' ')} lead ${cl?.lead ? `${b.phis[cl.lead.i].id}:${cl.lead.g.toFixed(2)}` : '-'}`);
    }
  }
  if (DEBUG_CAM) console.warn(`[toy-follow] t ${t.toFixed(2)} follow ${follow} pan ${pan.toFixed(3)} now ${JSON.stringify(now.phis.map((p) => [p.id, +p.phi.toFixed(3), +p.fx.toFixed(2)]))} lim ${lim.toFixed(3)} need ${need(t).pan.toFixed(3)} keep ${JSON.stringify([...gs].map(([id, g]) => [id, +(g / n).toFixed(2)]))} fit ${fit.toFixed(3)}`);
  if (Math.abs(pan) < 1e-4) return c;
  // turn the view (not the camera's place) by the pan: a positive angle looks toward camera-space +x
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -pan);
  const target = c.target.clone().sub(c.pos).applyQuaternion(q).add(c.pos);
  return { pos: c.pos.clone(), target, fov: c.fov, focus: c.focus };
}

/** a StageFrame re-read at t = 0 (for sub-frames before the scene starts) */
function atZero(f: StageFrame): StageFrame {
  const sc = f.scene;
  const cues: StageFrame['cues'] = {};
  for (const id of Object.keys(f.cues)) cues[id] = sc.director.actor(id, 0);
  return { ...f, t: 0, state: sc.blocking.at(0), cues, clock: sc.clock0 };
}

/**
 * how far along a ray from o the set stands (m): the room's far side, or the first piece of furniture before it (SOLIDS
 * but the chairs and the freezer's swing, as the strobe check counts them); Infinity from outside the room
 */
const SET_BOXES = SOLIDS.filter((o) => !o.name.startsWith('chair') && o.name !== 'freezer-swing').map((o) => new THREE.Box3(V(o.rect[0], o.y0, o.rect[1]), V(o.rect[2], o.y1, o.rect[3])));
/**
 * the set against the lens: the share of a gx×gy grid of rays through the frame that meet a piece of furniture (SOLIDS
 * but the chairs and the freezer's swing, each grown by `pad`, the plant's leaves by `plantPad`) within `dist` (m). A
 * plan pays `w` per share past `ok`; the side choice `side` (14's single on Felix from the window side stood in the
 * corner plant's leaves: its green filled half the frame)
 */
const SET_NEAR = { dist: 0.8, pad: 0.03, plantPad: 0.3, gx: 6, gy: 4, ok: 0.06, w: 6, side: 8 };
const SET_NEAR_BOXES = SOLIDS.filter((o) => !o.name.startsWith('chair') && o.name !== 'freezer-swing').map((o) => {
  const pd = o.name === 'plant' ? SET_NEAR.plantPad : SET_NEAR.pad;
  return new THREE.Box3(V(o.rect[0] - pd, o.y0, o.rect[1] - pd), V(o.rect[2] + pd, o.y1 + pd, o.rect[3] + pd));
});
const nearRay = new THREE.Ray();
const nearHit = V();
/** RIM_CLEAR's pieces: SET_BOXES with their names */
const RIM_BOXES = SOLIDS.filter((o) => !o.name.startsWith('chair') && o.name !== 'freezer-swing').map((o) => ({ name: o.name, box: new THREE.Box3(V(o.rect[0], o.y0, o.rect[1]), V(o.rect[2], o.y1, o.rect[3])) }));
const RIM_PTS = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const rimRay = new THREE.Ray();
const rimHit = V();
/** RIM_CLEAR: how far out along `dir` from the head the rim panel (w × h at D) can stand clear of the furniture, and the piece that holds it in ('' when it stands at D) */
function rimClear(head: THREE.Vector3, dir: THREE.Vector3, D: number, w: number, h: number) {
  const right = V().crossVectors(dir, UP_V).normalize();
  const up = V().crossVectors(right, dir).normalize();
  let d = D, at = '';
  for (const [a, b] of RIM_PTS) {
    const r = dir.clone().addScaledVector(right, (a * w) / 2 / D).addScaledVector(up, (b * h) / 2 / D);
    const L = r.length();
    rimRay.set(head, r.divideScalar(L));
    for (const o of RIM_BOXES) {
      if (o.box.containsPoint(head) || !rimRay.intersectBox(o.box, rimHit)) continue;
      const dd = (rimHit.distanceTo(head) - RIM_CLEAR.clear) / L;
      if (dd < d) {
        d = dd;
        at = o.name;
      }
    }
  }
  return { d: Math.max(RIM_CLEAR.min, d), at };
}
function setNear(c: CamPose, aspect: number) {
  const boxes = SET_NEAR_BOXES.filter((b) => b.distanceToPoint(c.pos) < SET_NEAR.dist);
  if (!boxes.length) return 0;
  const q = camOf(c, aspect).quaternion;
  const tanV = Math.tan((c.fov * Math.PI) / 360), tanH = tanV * aspect;
  let n = 0;
  for (let j = 0; j < SET_NEAR.gy; j++)
    for (let i = 0; i < SET_NEAR.gx; i++) {
      const u = ((i + 0.5) / SET_NEAR.gx) * 2 - 1, v = ((j + 0.5) / SET_NEAR.gy) * 2 - 1;
      nearRay.origin.copy(c.pos);
      nearRay.direction.set(u * tanH, v * tanV, -1).normalize().applyQuaternion(q);
      if (boxes.some((b) => nearRay.intersectBox(b, nearHit) && nearHit.distanceTo(c.pos) < SET_NEAR.dist)) n++;
    }
  return n / (SET_NEAR.gx * SET_NEAR.gy);
}
const ROOM_BOX = new THREE.Box3(V(ROOM.left, 0, ROOM.back), V(ROOM.right, ROOM.ceiling, ROOM.front));
function setDepth(o: THREE.Vector3, d: THREE.Vector3) {
  const slab = (b: THREE.Box3, lo: number, hi: number) => {
    let t0 = lo, t1 = hi;
    for (const k of ['x', 'y', 'z'] as const) {
      const inv = 1 / (d[k] || 1e-9);
      let a = (b.min[k] - o[k]) * inv, c = (b.max[k] - o[k]) * inv;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) return null;
    }
    return [t0, t1] as const;
  };
  const r = slab(ROOM_BOX, 0, Infinity);
  if (!r || !Number.isFinite(r[1])) return Infinity;
  let t = r[1];
  for (const b of SET_BOXES) {
    const h = slab(b, 0, t);
    if (h && h[0] > 0.05) t = Math.min(t, h[0]);
  }
  return t;
}

/**
 * a single or close-up whose subject looks for most of the shot (`most` of 9 moments) at a place or a thing, well to
 * one side (the look's sideways share across the lens past `side`, eased in), and sits on that side of the frame, is turned
 * so the face sits `x` of the half-width out on the other side: the room is where he looks (landscape / portrait)
 */
const LOOK_ROOM = { most: 5, side: [0.3, 0.45] as [number, number], x: { land: 0.22, port: 0.1 } };
function lookRoom(c: CamPose, a: THREE.Vector3, look: THREE.Vector3, aspect: number, P: boolean, shot: { t0: number; subject?: string; kind: string }): CamPose {
  const cam = camOf(c, aspect);
  const right = V().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
  const to = look.clone().sub(a).setY(0);
  if (to.lengthSq() < 1e-6) return c;
  const side = to.normalize().dot(right);
  // (eased in over the sideways share, so a look swinging past it doesn't step the frame)
  const w = smooth01((Math.abs(side) - LOOK_ROOM.side[0]) / (LOOK_ROOM.side[1] - LOOK_ROOM.side[0]));
  if (w <= 0) return c;
  const dir = Math.sign(side);
  const xd = -dir * (P ? LOOK_ROOM.x.port : LOOK_ROOM.x.land);
  const xa = a.clone().project(cam).x;
  // (already on the far side: the room is there)
  if (xa * dir <= xd * dir) return c;
  const tanH = Math.tan((c.fov * Math.PI) / 360) * aspect;
  const d = (Math.atan(xa * tanH) - Math.atan(xd * tanH)) * w;
  const g = globalThis as { __toyLookRoom?: Record<string, number> };
  const key = `${shot.t0.toFixed(2)} ${shot.kind} ${shot.subject}`;
  (g.__toyLookRoom ??= {})[key] = Math.max(g.__toyLookRoom[key] ?? 0, Math.abs(d));
  const target = c.target.clone().sub(c.pos).applyAxisAngle(V(0, 1, 0), -d).add(c.pos);
  if (DEBUG_CAM) console.warn(`[toy-lookroom-cam] t0 ${shot.t0.toFixed(2)} side ${side.toFixed(2)} xa ${xa.toFixed(3)} xd ${xd.toFixed(3)} turn ${((d * 180) / Math.PI).toFixed(2)} after ${target.clone().sub(c.pos).normalize().toArray().map((x) => x.toFixed(3))} look ${look.toArray().map((x) => x.toFixed(2))}`);
  return { ...c, target };
}

/**
 * a planned single, close or OTS keeps its side of the line: the side's stand-in point this far out (m). A single or
 * close with the master within asin(near) of the line and the face turned past `away` (rad, ~60°: 14's Felix at the
 * table, June at the stove behind him, seen at 68-110°) from the lens at most of its samples is planned from both
 * sides, and the face side kept if a clear camera there (no set against the lens, SET_NEAR) sees at least
 * three-quarters of the face (FACE_MAX) at most samples; for a scripted OTS, also where it sees the face within
 * `profile` (rad) and the master's side sees it from behind (past side-on) at most samples
 */
const SIDE_LOCK = { far: 30, near: 0.17, away: 1.05, profile: 1.2 };
/** unit vector perpendicular to a→b (horizontal), on the side `ref` is */
function sideOf(a: THREE.Vector3, b: THREE.Vector3, ref: THREE.Vector3) {
  const ab = b.clone().sub(a).setY(0);
  const n = V(-ab.z, 0, ab.x).normalize();
  if (ref.clone().sub(a.clone().add(b).multiplyScalar(0.5)).dot(n) < 0) n.negate();
  return n;
}

/**
 * the box's grips, thumbs up: the right hand on the box's +X side, the left on its −X side, the fingers
 * along −Z (the box's front faces its carrier). The set's defaults pointed the thumbs down, which carried
 * the box upside down.
 */
function fixGrips(set: SetLike) {
  const box = set.prop('box');
  if (!box) return;
  const frame = (y: THREE.Vector3, zApprox: THREE.Vector3, o: THREE.Vector3) => {
    const Y = y.clone().normalize();
    const Z = zApprox.clone().addScaledVector(Y, -zApprox.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o);
  };
  const oR = new THREE.Vector3().setFromMatrixPosition(box.grip);
  box.grip.copy(frame(V(1, 0, 0), V(0, -0.35, -1), oR));
  if (box.grip2) {
    const oL = new THREE.Vector3().setFromMatrixPosition(box.grip2);
    box.grip2.copy(frame(V(-1, 0, 0), V(0, -0.35, -1), oL));
  }
}

/**
 * a camera never stands outside the room's walls (it would see their backs): pull it in along its line
 * of sight to the target and widen the lens so the framing holds
 */
function keepInRoom(c: CamPose) {
  const m = 0.14;
  const lo = V(ROOM.left + m, 0.25, ROOM.back + m);
  const hi = V(ROOM.right - m, ROOM.ceiling - 0.12, ROOM.front + 1.5);
  const d = c.pos.clone().sub(c.target);
  const L = d.length();
  let k = 1;
  for (const ax of ['x', 'y', 'z'] as const) {
    const p = c.pos[ax];
    const tv = c.target[ax];
    if (p < lo[ax] && tv !== p) k = Math.min(k, (lo[ax] - tv) / (p - tv));
    if (p > hi[ax] && tv !== p) k = Math.min(k, (hi[ax] - tv) / (p - tv));
  }
  if (k >= 1 || k <= 0.05) return;
  c.pos.copy(c.target).addScaledVector(d, k);
  const half = (c.fov * Math.PI) / 360;
  c.fov = Math.min(80, (Math.atan(Math.tan(half) / k) * 360) / Math.PI);
  c.focus = L * k;
}

/**
 * a camera never stands inside the kitchen units or the furniture (the plans avoid them; this is the net under
 * them): pull it in along its line of sight to the target until it's clear, widening the lens so the framing holds
 */
/** how deep a point is inside what camClear keeps a camera out of (m; 0 when clear): its least way out of each */
function camDepth(p: THREE.Vector3, aim?: THREE.Vector3) {
  const m = CAM_CLEAR;
  let d = Math.max(0, ROOM.left + m - p.x, p.x - (ROOM.right - m), ROOM.back + m - p.z, 0.25 - p.y, p.y - (ROOM.ceiling - 0.12));
  if (p.x > KITCHEN.x0 - m && p.z < KITCHEN.zFront + m) d = Math.max(d, Math.min(p.x - (KITCHEN.x0 - m), KITCHEN.zFront + m - p.z));
  d = Math.max(d, PENDANT.shadeR + SHADE_CLEAR - Math.hypot(p.x - PENDANT.x, p.y - (PENDANT.rimY + PENDANT.shadeH * 0.5), p.z - PENDANT.z));
  const inBox = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) =>
    p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y > y0 && p.y < y1 ? Math.min(p.x - x0, x1 - p.x, p.z - z0, z1 - p.z, p.y - y0, y1 - p.y) : 0;
  for (const so of SOLIDS) {
    const pad = Math.max(m, softAhead(p, aim, so) ? NEAR_SOFT[so.name] ?? 0 : 0);
    d = Math.max(d, inBox(so.rect[0] - pad, so.rect[1] - pad, so.rect[2] + pad, so.rect[3] + pad, so.y0 - pad, so.y1 + pad));
  }
  return d;
}
/** a camera this deep (m) in a solid's margin takes the whole pull out of it; less, a share (none at its surface) */
const PULL_SOFT = 0.06;
function keepOutOfSolids(c: CamPose) {
  if (camClear(c.pos, c.target)) return;
  // (eased in over the margin's first PULL_SOFT: a camera leaving a padded box by a side its line of sight doesn't
  // cross dropped the whole pull at once, 06's portrait close at 1.77 s by 7 cm and 2° of lens inside a frame)
  const soft = smooth01(camDepth(c.pos, c.target) / PULL_SOFT);
  const d = c.pos.clone().sub(c.target);
  const L = d.length();
  let k = 1;
  for (let kk = 0.96; kk >= 0.3; kk -= 0.04)
    if (camClear(c.target.clone().addScaledVector(d, kk), c.target)) {
      // (to the solid's surface itself, found by halving: 4% steps of the pull stepped the camera and its lens as it
      // grazed a solid, 06's portrait opening by 7° at 1.8 s)
      let lo = kk, hi = Math.min(1, kk + 0.04);
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2;
        if (camClear(c.target.clone().addScaledVector(d, m), c.target)) lo = m;
        else hi = m;
      }
      k = lo;
      break;
    }
  k = 1 - (1 - k) * soft;
  if (k >= 1) return;
  c.pos.copy(c.target).addScaledVector(d, k);
  const half = (c.fov * Math.PI) / 360;
  c.fov = Math.min(80, (Math.atan(Math.tan(half) / k) * 360) / Math.PI);
  c.focus = L * k;
}

// ------------------------------------------------------------------ a stand-in room until toy-set's KitchenSet lands
function stubSet(cin: Cinema): SetLike {
  RectAreaLightUniformsLib.init();
  const pm = new THREE.PMREMGenerator(cin.renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.045, 0.05), side: THREE.BackSide })));
  const lampDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.8) }));
  lampDisc.position.set(0, 1.4, 0);
  lampDisc.rotation.x = Math.PI / 2;
  envScene.add(lampDisc);
  const env = pm.fromScene(envScene, 0.03).texture;
  pm.dispose();
  const root = new THREE.Group();
  const V2 = (o: Parameters<typeof vinyl>[0]) => vinyl({ env, envI: 0.3, ...o });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], r: [number, number, number] = [0, 0, 0], parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...p);
    mesh.rotation.set(...r);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(new THREE.PlaneGeometry(10, 10), V2({ color: 0x9a7a5a, rough: 0.7 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const wallM = V2({ color: 0x4f6474, rough: 0.9 });
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [0, ROOM.ceiling / 2, ROOM.back]);
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [ROOM.left, ROOM.ceiling / 2, 0], [0, Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(10, ROOM.ceiling), wallM, [ROOM.right, ROOM.ceiling / 2, 0], [0, -Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.12, 0.3) }), [WINDOW.cx, (WINDOW.y0 + WINDOW.y1) / 2, ROOM.back + 0.01]);
  const wood = V2({ color: 0xc9a27a, rough: 0.5, coat: 0.3 });
  add(new THREE.BoxGeometry(TABLE.w, TABLE.thick, TABLE.d), wood, [0, TABLE.top - TABLE.thick / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.02, 0.016, TABLE.top - TABLE.thick, 12), wood, [sx * (TABLE.w / 2 - 0.07), (TABLE.top - TABLE.thick) / 2, sz * (TABLE.d / 2 - 0.07)]);
  const chairs: Record<string, THREE.Group> = {};
  const chairM = V2({ color: 0xd3a24a, rough: 0.55, coat: 0.25 });
  for (const [k, s] of Object.entries(SEATS)) {
    const ch = new THREE.Group();
    ch.position.set(s.chair.x, 0, s.chair.z);
    ch.rotation.y = s.chair.yaw;
    add(new THREE.BoxGeometry(0.44, 0.035, 0.42), chairM, [0, 0.4 - 0.0175, 0], [0, 0, 0], ch);
    add(new THREE.BoxGeometry(0.44, 0.2, 0.03), chairM, [0, 0.72, -0.21], [0, 0, 0], ch);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.01, 0.38, 8), V2({ color: 0x1b1d22 }), [sx * 0.19, 0.19, sz * 0.18], [0, 0, 0], ch);
    root.add(ch);
    chairs[k] = ch;
  }
  const bulb = V(PENDANT.x, PENDANT.bulbY, PENDANT.z);
  const shade = add(new THREE.SphereGeometry(PENDANT.shadeR, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), V2({ color: 0xe0a43a, side: THREE.DoubleSide }), [0, PENDANT.rimY, 0]);
  shade.castShadow = false;
  const lamp = new THREE.SpotLight(0xffc78f, 9, 7, 1.0, 0.7, 2);
  lamp.position.copy(bulb);
  lamp.target.position.set(0.09, TABLE.top, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.radius = 4;
  root.add(lamp, lamp.target);
  const moon = new THREE.DirectionalLight(0x8fa9ff, 0.7);
  moon.position.set(-0.8, 2, -3);
  const front = new THREE.RectAreaLight(0xffe2c8, 1.2, 2.4, 1.2);
  front.position.set(0, 1.4, 2.6);
  front.lookAt(0, 1.0, 0);
  root.add(moon, front, new THREE.HemisphereLight(0x5a6a9a, 0x4a3a2e, 0.45));
  // props (simple stand-ins), grips at their origins
  const props: Record<string, { obj: THREE.Object3D; grip: THREE.Matrix4; grip2?: THREE.Matrix4 }> = {};
  const mkProp = (name: string, g: THREE.BufferGeometry, color: number, grip: THREE.Matrix4, grip2?: THREE.Matrix4) => {
    const m = new THREE.Mesh(g, V2({ color, rough: 0.6 }));
    m.castShadow = true;
    const o = new THREE.Group();
    o.add(m);
    root.add(o);
    props[name] = { obj: o, grip, grip2 };
  };
  const box = new THREE.BoxGeometry(0.34, 0.2, 0.25);
  box.translate(0, 0.1, 0);
  mkProp('box', box, 0xc49a6c, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0.17, 0.1, 0), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.17, 0.1, 0));
  const letter = new THREE.BoxGeometry(0.16, 0.002, 0.22);
  mkProp('letter', letter, 0xfbf8f1, new THREE.Matrix4());
  const glass = new THREE.CylinderGeometry(0.04, 0.035, 0.12, 24);
  glass.translate(0, 0.06, 0);
  mkProp('glass', glass, 0xbfd8e8, new THREE.Matrix4().setPosition(0, 0.06, 0));
  const held = new Map<string, THREE.Matrix4 | null>();
  const dropped = new Map<string, string>();
  return {
    root,
    env,
    bulb,
    hold(name, g) {
      held.set(name, g);
    },
    chairSlide(seat, m) {
      const s = SEATS[seat as 'chair-june'];
      const ch = chairs[seat];
      if (s && ch) ch.position.set(s.chair.x - Math.sin(s.chair.yaw) * m, 0, s.chair.z - Math.cos(s.chair.yaw) * m);
    },
    update(f) {
      for (const [name, p] of Object.entries(props)) {
        const g = held.get(name);
        const anyoneHolds = Object.values(f.state.actors).some((a) => a.hold.L === name || a.hold.R === name);
        if (g) {
          const m = g.clone().multiply(p.grip.clone().invert());
          m.decompose(p.obj.position, p.obj.quaternion, p.obj.scale);
          p.obj.visible = true;
        } else {
          const r = (PROP_REST as Record<string, { pos: [number, number, number]; yaw: number }>)[name];
          p.obj.visible = !!r && !anyoneHolds;
          if (r) {
            p.obj.position.set(...r.pos);
            p.obj.rotation.set(0, r.yaw, 0);
          }
        }
      }
      void dropped;
    },
    prop: (name) => props[name] ?? null,
    cameras(portrait) {
      const out: Record<string, CamPose> = {};
      for (const [k, v] of Object.entries(CAMERAS)) {
        const c = (v as Record<'land' | 'port', { pos: [number, number, number]; target: [number, number, number]; fov: number; focus: number }>)[portrait ? 'port' : 'land'];
        out[k] = { pos: V(...c.pos), target: V(...c.target), fov: c.fov, focus: c.focus };
      }
      return out;
    },
  };
}

export function createLook(): Look {
  return new ToyLook();
}
