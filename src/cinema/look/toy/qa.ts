import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { StageFrame } from '../../../show/stage/look.ts';
import { BONES, DIMS, FACE, HAND_BONES, bindJoints, type BoneName, type CharId } from './rig.ts';
import { PALM, handCapsules } from './hands.ts';
import { headExact } from './sculpt-face.ts';
import { CHAIR, DOOR, DOORWAY, DRESSING, KITCHEN, OBSTACLES, ROOM, SEAT_Y, SOLIDS, TABLE, WINDOW } from './set-layout.ts';
import { OPENINGS, OPENING_NAMES, valueOpen, type Opening } from './set-openings.ts';
import { tableAprons, tableLegs } from './set-furniture.ts';

/**
 * INTERACTION QA for the toy book scenes: an audit of every way the cast and the set can disagree,
 * over a scene's whole timeline. The user's notes behind it: a door that opens through the people
 * and that nobody opens; a letter pushed into Felix's chest; crossed arms that pass through each
 * other; a glass that stands wrong. This finds that whole class of problem automatically.
 *
 *   npx tsx render/toy-qa.ts --video book-01 --out <dir>          (the command; see that file)
 *
 * It reads ONLY the scene engine and the posed scene graph: it never changes a pose. With `?toyqa=1`
 * the KitchenSet attaches it (set.ts) and it installs `window.__toyQA`:
 *
 *   fast = true        frames pose only (no rendering): a scene audits in seconds
 *   scan(t0, t1, fps)  pose every sample in order and return every suspect record
 *   cam / mark         a debug camera and a marker for close-ups (or ?qacam=px,py,pz,tx,ty,tz,fov&qamark=x,y,z)
 *   label              a caption drawn over the frame
 *
 * ── What it builds each sample ──────────────────────────────────────────
 *   the cast    from each character's Bones (rig.ts BONES): capsules for the limbs, the neck and every
 *               finger, ellipsoids for the pelvis, waist, chest and cranium, boxes for the shoes. Radii are
 *               the rig's BARE dims (rig.ts DIMS / HAND / FACE), inside the drawn clothes, so a reported
 *               overlap is a real one.
 *   the set     the table (top, apron, legs), both chairs (seat, back), the counter run, the fridge and
 *               the hood, the walls with their openings, the radiator and the furniture, the door leaf,
 *               the casement and the freezer door (their live pivots), and every prop (its live matrix).
 *
 * ── The checks (record kinds) ───────────────────────────────────────────
 *   penetration     a body part inside the set or a prop by more than TOL
 *   self            arms through the torso or each other (crossed arms), legs through each other
 *   contact         two people through each other
 *   held-inside     a held prop inside a body (the letter in the chest)
 *   held-float      a held prop not touching the hand that holds it
 *   prop-overlap    props at rest through each other or into the set
 *   drop-jump       a prop let go of away from the hand that held it (the set lays it where the hand never brought
 *                   it: a put-down out of reach), checked on the first sample after the release
 *   prop-jump       a prop at rest that moves with no hand on it (a rest spot changing mid-scene)
 *   pick-jump       a prop taken up that leaps to the hand (it moved more than PICK between its last sample at rest and
 *                   its first in the hand: the reach fell short of where it rests)
 *   tilt            a glass, mug, carton or kettle not upright (resting: any tilt; held: past TILT_HELD)
 *   unoperated      a door / window / freezer opening with no hand within reach of its handle, or pushed shut
 *                   (the front door's closer, the freezer's seal) with nobody touching the leaf; the lamp switched
 *                   with no hand on its wall switch (a bare `@set lamp`, or the hand not there at `since`)
 *   swing-hit       a body in the leaf's path while it moves (the leaf swept between samples)
 *   doorway-closed  someone passing the front door's opening while it's under DOOR_PASS open
 *   foot-slide / foot-float / foot-sink   planted feet that slide, standing feet off the floor, soles below it
 *
 * ── The shot on screen (the look's camera at each sample; CAM_TOL) ───────
 *   lens-near       a share of the frame's rays (a 16×9 grid) hitting something within NEAR of the lens: the lens
 *                   against a person, the coats, a wall (the frame filled by a blur)
 *   foreground      one object that isn't a person filling a share of the frame within FG of the lens (a kettle,
 *                   the lamp shade: foreground clutter)
 *   edge-prop       in a single or a close-up, a prop in the other character's hand cut by the frame's edge (the
 *                   bright wedge)
 *   occluder        an object near the lens (not the table, a chair or a wall: a prop, the kettle, the plant, the
 *                   lamp shade) standing in front of a person in the frame: foreground clutter over someone
 *   other-in-single in a single or a close, the other actor and what they hold filling OTHER_SHARE or more of the frame
 *                   (their arm and a lit sandwich across a third of June's single: the over-the-shoulder look in a single)
 *   face-away       a walking actor in the frame whose face is turned from the lens past side-on (depth: rad past 90°);
 *                   judged against the released film's own run of it (a walk away from the lens is often the blocking)
 *   face-hidden     a prop or a hand (held or not, theirs or not) between the lens and a fifth or more of a face turned
 *                   to the camera and in frame: a page read in front of the face, a mug, the laptop lid ("own hand" = theirs)
 *
 * ── Continuity at the renderer's sub-frames (jumps(); JUMP_TOL) ─────────
 *   Every output frame is posed at its n sub-frames as cinema.ts renders them (the motion blur averages them) and the
 *   tracked points (each actor's head, face, neck, chest, pelvis, elbows, wrists, fingers, knees, ankles, toes; every
 *   prop, held or resting; the chairs; the three leaves; the camera) are compared step by step:
 *   jump            a point that steps further than its neighbours' velocity carries it (a double image inside a frame,
 *                   a pop between frames), or past a body's speed limit with no neighbour to compare
 *   overspeed       a point past the speed limit but as fast as its neighbours (smooth, too fast: a smear)
 *   head-whip       a head turning past JUMP_TOL.headTurn (rad/s) inside a shot: a head spinning in place (depth: rad/s)
 *   cut-jump        a pose that changes across a cut (the eye-line cheat re-aims the faces there: a jump cut, not a double)
 *   cam-jump        the camera turning, moving or zooming inside a frame, or between frames of one shot, by more than
 *                   its neighbours (a cut is a change of shot between frames, never inside one); cam-overspeed: smooth
 *                   but past CAM_SPEED
 *   Each record says where (inside a frame / between frames / across a cut, the aspect, off screen when no part of it is
 *   in the shot) and the worst part's step, speed and its neighbours' speed.
 *
 * ── The figures' surfaces (skin(); SKIN_TOL) ────────────────────────────
 *   skin-through    a patch of a figure's skin seen through its clothes: an ID pass of the shot (skin, clothes, the
 *                   rest, with view depth), and again with the skin taken out. "Through a crack": a skin patch walled in
 *                   by the figure's own clothes whose edge with them doesn't occlude them (a hand on a jumper does);
 *                   "poking out": an island of skin within POKE outside the clothes' surface, walled in by them
 *                   (depth: the patch's width, m; the note says the view: back, three-quarters behind, side, front, and,
 *                   from a winding pass (windPass), the share of the patch inside its clothes' solid and inside out: an
 *                   inside-out share is a fold in them; the rest, a hole or an opening; SKIN_TOL.parity)
 *   cloth-through   the same crack test for a figure's undershirt (top) walled in by its outer layer (outer, trim): a
 *                   T-shirt through a hole in the overshirt or cardigan (SKIN_TOL.clothEnclosed); the same material shown
 *                   through itself (a sleeve tube through its own shoulder) has one ID and isn't seen
 *   iris-hidden     (the skin pass) an eye not turned from the lens, its white in view, with under SKIN_TOL.irisVisible of
 *                   a face-on iris disc of its painted iris in view: the white eye of a look turned past the socket (an
 *                   ID pass of the eyeballs, the iris cap coded apart from the white; depth: the share of the disc not in
 *                   view; the note says the eye's turn in its socket)
 *   strobe          (continuity pass) a visible point stepping over STROBE_TOL.px on screen between neighbouring sub-frames
 *                   of one frame, at the output resolution: the motion blur shows it as n separate copies (depth: px)
 *   snap            the same, but a step or two among still ones (at most one in eight over a third of the largest): a pop inside the frame
 *                   that more sub-frames can't smooth (toy-camera: 03~look-inside's nose at 9.33 s)
 */

// ════════════════════════════════════════════════════════════ tunables
export const QA_TOL = {
  /** report an overlap deeper than this (m) */
  depth: 0.01,
  /** a hand into its own face's front (FACE's jaw, chin and cheeks, inside the sculpt's blend) past depth + this (m) */
  face: 0,
  /** a hand into its own cranium (the forehead, the temple, the crown) past depth + this (m). At 0.012 Felix's fingers
   * sunk 1.6-1.9 cm into his forehead in 16's rub (45.6, 45.9-46.0; critic r15) went unreported; at 0.008 his 1.9 cm shows
   * and Ada's eye rub (19 at 60.3, 1.7 cm, knuckles in the socket, the director's accepted gesture) doesn't; over 01-19 at
   * 15 fps with this at 0.002 only those two and June's hand in her hair (06 at 23.2, 2.9 cm) came up */
  head: 0.008,
  /** an upper arm may press this far into the torso before it counts (the sculpt blends them) (m) */
  upperArm: 0.03,
  /** fingers may sink this far into what they hold (m) */
  grip: 0.03,
  /** a hand on a handle may sink this far into the leaf (m) */
  handle: 0.025,
  /** a held prop farther than this from its hand floats (m) */
  float: 0.015,
  /** a prop let go of farther than this from the hand that held it jumped (m: the hand starts withdrawing at the release) */
  release: 0.05,
  /** a resting prop that moves farther than this between samples with no hand on it jumped (m), or turns more than FLIP (rad) */
  jump: 0.02,
  flip: 0.35,
  /** for this long after a hand lets go of a prop its fingers keep the grip's allowance against it (s: they open) */
  letGo: 0.3,
  /** a prop taken up that moves farther than this between its last sample at rest and its first in the hand leapt (m) */
  pick: 0.06,
  /** a hand this close to a handle can be working it (m) */
  reach: 0.12,
  /** a push that shuts a door on its closer (or the freezer): a body part this close to the leaf (m) */
  push: 0.06,
  /** how far into a move (share of the change) it must have been worked */
  operated: 0.35,
  /** the front door must be this open for someone to pass */
  pass: 0.8,
  /** held containers may tip this far (rad) away from a mouth; resting ones not at all (RESTING_TILT) */
  tiltHeld: 0.6,
  tiltResting: 0.06,
  /** a planted foot: its whole sole this close to the floor (m); sliding faster than this (m/s) and farther than SLIDE_MIN */
  planted: 0.015,
  slide: 0.12,
  slideMin: 0.008,
  /** standing feet both higher than this float (m); a sole lower than -SINK sinks */
  float_: 0.02,
  sink: 0.012,
};

/** the shot on screen: the ray grid, and the shares of it that make a lens-near or foreground record */
export const CAM_TOL = {
  gx: 16,
  gy: 9,
  /** lens-near: this share of the frame's rays hit something within NEAR (m) of the lens */
  near: 0.35,
  nearShare: 0.12,
  /** foreground: one object that isn't a person fills this share of the frame within FG (m) of the lens */
  fg: 1.1,
  fgShare: 0.08,
  /** a prop resting within this distance of a person's head (m, level) is theirs (occluder: theirs to be behind);
   *  edge-prop: at least EDGE_IN of a prop in the other's hand in the frame */
  edgeOwn: 0.6,
  edgeIn: 0.05,
  /** …and at most this share in the frame (more is the prop in the shot, not a sliver at its edge) */
  edgeMax: 0.35,
  /** occluder: an object within OCC (m) of the lens hiding a person on at least OCC_RAYS of the frame's rays */
  occ: 2.5,
  occRays: 3,
  /** face-hidden: a prop or a hand between the lens and at least this share of a face's points turned to it and in frame */
  faceShare: 0.2,
  /** other-in-single: in a single or a close, the other actor (any part) and what they hold on at least this share of the
   *  frame (a soft sliver of their head is allowed: the grid's rays only reach CAM_TOL.occ from the lens) */
  otherShare: 0.06,
  /** …and in one played as an over-the-shoulder over the other (the planner's turn), past this share */
  otherOts: 0.3,
};
// look-dev: &camtol=fg:1.6,fgShare:0.03 overrides CAM_TOL (tuning the camera checks on known shots)
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('camtol') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in CAM_TOL) (CAM_TOL as Record<string, number>)[k] = Number(v);
  }

/**
 * continuity (jump, cam-jump): the pose and the camera at the renderer's own sub-frames (cinema.ts frame(): n of them
 * over the shutter, ts = t + ((k + 0.5)/n − 0.5)·shutter/fps), every output frame in order. The motion blur averages a
 * frame's sub-frames, so a pose that steps between two of them shows as a double image; a step between frames pops.
 */
export const JUMP_TOL = {
  /** the fastest each kind of point moves in real motion (m/s: a walking head ~1.5, a fast hand ~4, a swinging foot ~4) */
  speed: { head: 3, torso: 3, elbow: 4.5, hand: 6, knee: 4, foot: 6, prop: 6 } as Record<string, number>,
  /** a step shorter than this never counts (m): nothing doubles under it */
  min: 0.01,
  /** a step longer than its neighbours' velocity carries it by more than this is a jump (m) */
  excess: { head: 0.012, torso: 0.012, elbow: 0.02, hand: 0.02, knee: 0.02, foot: 0.025, prop: 0.02 } as Record<string, number>,
  /** the camera's apparent turn (its view's turn, its move over the distance to what it frames, half its zoom) (rad/s);
   *  a step under CAM_MIN (rad) never counts; past CAM_EXCESS (rad) beyond the neighbours' it's a jump */
  camSpeed: 1.0,
  camMin: 0.003,
  camExcess: 0.004,
  /** a step's allowance beyond EXCESS grows by this share of how far its neighbours' velocity carries it (a curved path) */
  curve: 0.35,
  /** head-whip: a head turning faster than this (rad/s; a quick glance is ~7) between two samples of one shot. A head
   *  spinning in place moves no tracked point fast enough for a jump: 19's foreground June swung ~90° and back in a tenth
   *  of a second at 59.2 s, only an informational overspeed of the face point */
  headTurn: 9,
};
/**
 * strobe (in the continuity pass): the renderer averages a frame's n sub-frames, so anything that moves on screen more
 * than a few pixels between two of them shows as n separate copies (a fast head turn in a close-up: three sets of brows
 * and eyes, each step under a centimetre). Each visible figure's eyes, brows, nose, mouth and chin (where the face is
 * turned to the lens), its head's outline (crown, ears, sides, back), its wrists and fingers, every held prop's corners,
 * and the camera's travel over the whole image (a 5×5 grid at the focus distance and at 3 m) are projected at the output
 * resolution; a step over PX between neighbouring sub-frames of one frame is a record.
 */
export const STROBE_TOL = {
  /** the most a point may move between neighbouring sub-frames (px at the output resolution) */
  px: 3,
  /** the output's long side (px): 1920×1080, 1080×1920 */
  out: 1920,
};
// look-dev: &jumptol=min:0.02,camSpeed:2 overrides the scalar JUMP_TOL entries
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('jumptol') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in JUMP_TOL && typeof (JUMP_TOL as Record<string, unknown>)[k] === 'number') (JUMP_TOL as Record<string, unknown>)[k] = Number(v);
  }

/**
 * skin-through (skin()): an ID render of the frame from the shot's own camera (pinhole, no blur), every mesh flat, each
 * pixel's code and view depth to a float target: each figure's skin (head, neck, bare arms, hands, lids), its clothes
 * (top, outer, legs, trim), the rest of it (hair, shoes, glasses, eyes), everything else; then the same with the skin
 * taken out. A skin patch whose outline is ENCLOSED or more its own clothes, with under OCCLUDING of that edge the skin in
 * front of them, is skin seen through a crack in them (the neck through a gap under Felix's collar from a high camera
 * behind him, 06 at 7.2-8.1 s); a hand on a jumper is walled in too, but in front of it all round.
 */
export const SKIN_TOL = {
  /** the ID pass's long side (px) */
  px: 1280,
  /** a crack: a skin patch whose outline is this share or more its own figure's clothes ... */
  enclosed: 0.75,
  /** ... with under this share of that edge occluding (the skin over 4 mm nearer the lens than the clothes across it:
   *  a hand over a jumper occludes it; through a crack the clothes' edge lies over the skin or meets it) */
  occluding: 0.3,
  edge: 0.004,
  /** ... and with under FRONT_SHARE of that edge clothes over FRONT (m) nearer the lens than the skin: another limb's
   *  sleeve in front of it, so the skin is only cut off by something in front, a view and not a tear (toy-cloth: Felix's
   *  far forearm between its own rolled cuff and his near sleeve over his shoulder, 04~real-case at 5.1-6.9 s, 09, 12) */
  front: 0.02,
  frontShare: 0.6,
  /** poking out: skin on the outside of its own clothes within POKE (m; a hand resting on a lap is its thickness over
   *  it, ~1.5 cm, except at its rim) ... */
  poke: 0.005,
  /** ... in a patch with this many core pixels (all four neighbours in it: not a rim's sliver) */
  pokeCore: 8,
  /** the smallest patch (px at PX: a few pixels of the long side) */
  minPx: 6,
  /** cloth-through: an undershirt patch walled in by the outer layer (overshirt, cardigan, robe, its trim) this share or more
   *  (stricter than skin: a T-shirt seen in an open overshirt or cardigan is 90-94% walled, running on into the neck above it) */
  clothEnclosed: 0.97,
  /** the parity test: a crack patch counts only if this share or more of it is inside its own clothes' solid (each piece
   *  is meshed closed from its field, sculpt.ts: a point inside it shows only through a hole or an inside-out fold in its
   *  surface) or just over their surface (skin come through them, within POKE); the rest of it seen through an opening
   *  (a cuff, an open front), outside the solid; 0: every patch counts (no parity test).
   *  Left at 0: measured (2026-10-11), an inside-out fold reads 95-100% inside out (06's sleeve at 5199702c, both aspects)
   *  where every accepted opening reads 0% (the hands at their cuffs in 10 and 13, the open fronts in 09, 09b and 13: 0-14%
   *  inside), but a hole down a crevice reads as an opening too (06's collar at 5199702c: 1-20% inside, 18-65% just over;
   *  09~speed-limits' wrist: 6-7%, 53-66%; the cuffs: 1-13%, 7-88%): the skin there is outside the solid, seen past it,
   *  as through a cuff. So the shares go in each patch's note (an inside-out share is a fold for certain), and gate nothing */
  parity: 0,
  /** iris-hidden: an eye facing the lens whose painted iris (and pupil) shows on less than this share of a face-on iris
   *  disc, while its white is in view: the white eye of a look turned past the socket, the iris round the ball's side
   *  away from the lens (14's Felix looking round at June, 1.0, 13.2, 35.6 s: 0-9% where a glance reads 40-90%; the
   *  director; 15%: June's glance at 01's 2.6-3.0 s shows her iris at the corner, 18-22%, and stays). (Not of what of it the ball leaves to the lens: turned that far, the ball itself hides it, 95-100% of the
   *  little that's left in view) ... */
  irisVisible: 0.15,
  /** ... not turned from the lens: its socket's axis within this of the line to the lens (rad; 14's white eyes were 63-90°
   *  off; an eye in profile shows its white side by nature, June at 14's 20 s: 3% of a disc, but on only 0.38 of a disc of
   *  white: the white rule leaves it out) ... */
  irisFacing: 1.75,
  /** ... the white in view: at least this many face-on iris discs of it (a blink or a squint hides both; 14's white eyes
   *  0.57-0.98) ... */
  irisWhite: 0.5,
  /** ... and the eye big enough to judge: a face-on iris disc of at least this many px at PX ... */
  irisMinPx: 20,
  /** ... hidden for a cause: the eye turned in its socket away from the lens by this much more than the socket is (rad:
   *  14's white eyes 29-32° across; a face in profile shows its eye's white side with the iris edge-on and the eye near the
   *  middle of its socket, 00's Felix at 30.7-36.7 s, 7-9°), or something over an iris the ball itself leaves to the lens
   *  (irisCover) */
  irisTurn: 0.2,
  /** ... covered: the ball leaves this much of a face-on disc to the lens and under irisVisible of that is in view */
  irisCover: 0.25,
};
/**
 * the face pass (in the skin pass, for faces big enough to judge; pixar-face's split face, 2026-10-17):
 *   teeth-through  the teeth or the tongue seen poking through the face's own surface (the ID pass again with the inner
 *                  pieces hidden finds the 'face' mesh's FRONT face just behind them: through the lips, its 'lip' code ±1,
 *                  or the chin or a cheek, 0; seen through the open mouth, the pocket's walls ±2 lie behind them: fine)
 *   lid-through    an eyeball seen poking through its lid (a lid's front face just behind the ball's visible surface)
 *   lip-cross      the lips through each other: the 'face' mesh alone from straight in front of the mouth (an orthographic
 *                  ID pass in head space), and a column of it where the lower lip ('lip' -1) shows above the upper (+1)
 *                  (depth: the share of the mouth's columns crossed)
 *   (depth: the patch's px at SKIN_TOL.px, as a share of the face's height in px)
 */
export const FACE_QA = {
  /** a figure's head at least this share of the frame's height (smaller, a mouth can't be judged) */
  minHead: 0.08,
  /** the face's front surface this close behind an inner piece's visible surface: it pokes through (m) */
  teeth: 0.015,
  /** a lid's front surface this close behind the ball's visible surface: the ball through the lid (m) */
  lid: 0.004,
  /** the smallest patch (px at SKIN_TOL.px) */
  minPx: 6,
  /** lip-cross: the frontal view's size (px; head space: LIP_VIEW wide and high, in mouth half-widths) and the share of the
   *  mouth's columns (those with both lips) crossed that counts */
  lipW: 192,
  lipH: 128,
  lipView: 1.8,
  lipShare: 0.06,
  /** lip-cross: the lower lip this far above the upper in a column counts (m). Calibrated on pixar-face's morph rig (book-01,
   *  2026-10-17): a closed mouth's lower-lip edge poking 2.4-3.8 mm through the upper just over the seam reads as a doubled
   *  lip line in a close; the seam's own one-row interleave (0.8-1 mm at this size) doesn't count */
  lipDepth: 0.0015,
};
/** lipView's close-up of the mouth (tools/toyqa/lipview.mts): the camera this far in front of the lips (m), at this fov (deg) */
const LIP_CLOSE = { dist: 0.9, fov: 16 };
// look-dev: &qatol=depth:0.005,face:0 overrides QA_TOL
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('qatol') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in QA_TOL) (QA_TOL as Record<string, number>)[k] = Number(v);
  }
// look-dev: &faceqa=teeth:0.02,minHead:0.05 overrides FACE_QA
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('faceqa') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in FACE_QA) (FACE_QA as Record<string, number>)[k] = Number(v);
  }
// look-dev: &skintol=enclosed:0.6,poke:0.008 overrides SKIN_TOL
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('skintol') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in SKIN_TOL) (SKIN_TOL as Record<string, number>)[k] = Number(v);
  }
/**
 * finger-through and twinning (the Pixar pass, 2026-10-17; docs/17-pixar-bar.md rows 6 and 8):
 *   finger-through  two digits of one hand through each other (the knuckles' own overlap at the palm left out)
 *   twin-hands      (a report for the acting) one actor's left arm the mirror of the right through the chest's midplane:
 *                   wrists, elbows and the hands' turn alike, held TWIN.minDur or longer (the note says where the hands are)
 *   twin-pose       (a report for the acting) two actors in the frame in the same pose, or each other's mirror: their
 *                   spine, neck, head, upper arms, forearms, thighs and shins within TWIN.pose of each other on average
 *   Both twin kinds count only with what twins in the frame; depth = how alike (1 = identical, 0 = at the threshold).
 */
export const TWIN = {
  /** finger-through: two digits overlapping deeper than this (m) */
  finger: 0.006,
  /** ... leaving out each segment's first share at the knuckle (adjacent fingers meet there by design) */
  fingerRoot: 0.35,
  /** twin-hands: the mirrored left wrist and elbow within these of the right (m, at June's size: scaled by the figure) */
  wrist: 0.05,
  elbow: 0.06,
  /** ... and the hands turned alike (the fingers' way and the back's) within this (rad) */
  turn: 0.45,
  /** twin-pose: the mean angle between the two figures' body segments (rad), the same or mirrored */
  pose: 0.2,
  /** only a run held this long counts (s; toy-qa drops shorter runs of the twin kinds) */
  minDur: 1.0,
};
/**
 * framing (the Pixar pass: new heads move the cameras a little, so the frames are checked on every sample, as played):
 *   framing   a face turned to the lens and with its eyes in the frame cut by the frame's edge (FRAMING.cut of its points
 *             outside it); in a single, close or over-the-shoulder on them, the eyes outside the band (FRAMING.eyes: the
 *             eye-line's height from the top, as a share of the frame), or the crown cut off in a single (b says which;
 *             depth = the share of the face out, or how far outside the band the eyes are)
 */
export const FRAMING = {
  /** a face cut: this share or more of its points turned to the lens outside the frame, its eyes inside */
  cut: 0.12,
  /** the eye-line's band (from the top, share of the frame height) for the subject of a single/close/OTS, by aspect */
  eyes: { port: [0.18, 0.5], land: [0.15, 0.55] } as Record<'port' | 'land', [number, number]>,
  /** the crown counts as cut in a single (not a close) past this share of the frame height above the top */
  crown: 0.0,
};
// look-dev: &twintol=pose:0.25,wrist:0.04 overrides TWIN
if (typeof location !== 'undefined')
  for (const kv of (new URLSearchParams(location.search).get('twintol') ?? '').split(',').filter((x) => x.includes(':'))) {
    const [k, v] = kv.split(':');
    if (k in TWIN) (TWIN as Record<string, number>)[k] = Number(v);
  }
// ('face': pixar-face's front of the head with the morphs, split from 'head' in the Pixar pass)
const SKIN_PIECES = ['head', 'face', 'neck', 'arms', 'handL', 'handR', 'lidU', 'lidD'];
const GARMENT_PIECES = ['top', 'outer', 'legs', 'trim'];
/** the face's inner pieces (pixar-face's split, 2026-10-17: the teeth, the tongue and 'mouth', the mouth's far wall, an
 *  ellipsoid on the jaw drawn BackSide) and the eyeball ('ball': the mesh with the iris uniform), coded apart in the ID pass
 *  (class 3: neither skin nor clothes) for the face pass */
const INNER_PIECES = ['teethU', 'teethD', 'tongue', 'mouth', 'ball'];

/** face-away leaves out these walks, the blocking's own (the director): 10's June going to the wall switch away from the
 *  lens in the wide (44.3-45.1 s, "JUNE gets up and switches off the light at the wall"), and her walk back to her chair
 *  in the dark after it (45.8-46.6 s; t0/t1 limit an entry to a stretch of the scene); 13's June going to the switch
 *  in its opening (2.43-3.7 s, "@do JUNE go lamp-switch 2.4") */
const FACE_AWAY_OK: { scene: string; actor: string; to: string; t0?: number; t1?: number }[] = [
  { scene: 'book-10', actor: 'JUNE', to: 'lamp-switch' },
  { scene: 'book-10', actor: 'JUNE', to: 'chair-june', t0: 43, t1: 48 },
  { scene: 'book-13', actor: 'JUNE', to: 'lamp-switch' },
  // (14's June turning from the stove into her walk to the table, 12.93-13.03 s: the director)
  { scene: 'book-14', actor: 'JUNE', to: 'table', t0: 12.8, t1: 13.2 },
  // (15's Felix jumping up for the shrieking kettle, his back to the lens before his first line, 1.83-2.23 s: the director)
  { scene: 'book-15', actor: 'FELIX', to: 'stove', t0: 1.5, t1: 2.4 },
];

/** face-hidden leaves out these props in their holder's own hand: the spoon held up as a microphone at June's mouth (09b
 *  4.8-5.0 s, the director: intended) */
const FACE_OWN = new Set(['spoon']);
/** ...and these, held by `actor` in that scene from t0 to t1 s (in that aspect, if given): 17's letter Felix reads held up to
 *  his face, over his mouth and chin in the portrait single (35.65 s, the director: his own prop at his own face) */
const FACE_OWN_AT: { scene: string; actor: string; prop: string; t0: number; t1: number; aspect?: 'land' | 'port' }[] = [
  { scene: 'book-17', actor: 'FELIX', prop: 'letter', t0: 35.5, t1: 35.8, aspect: 'port' },
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CAST: Record<CharId, string> = { june: 'JUNE', felix: 'FELIX', okafor: 'OKAFOR', ada: 'ADA' };

// ════════════════════════════════════════════════════════════ solids
/** a sphere sample of a solid (r = 0 for a surface point) */
interface Ball {
  c: THREE.Vector3;
  r: number;
}

/**
 * a solid: a signed distance (world metres) and sample balls covering it. depth(A, B) =
 * max(max over A's balls of r - sdB(c), max over B's balls of r - sdA(c)).
 */
interface Solid {
  name: string;
  /** who it belongs to: an actor id, 'set', 'prop', or an opening */
  owner: string;
  /** body part tag (torso, head, neck, upper, fore, hand, thigh, shin, foot) or the prop / set piece */
  tag: string;
  side?: 'L' | 'R';
  /** a hand's digit ('palm', 'thumb', or the finger's name in HAND_BONES: 'index', 'middle', …) */
  digit?: string;
  sd(p: THREE.Vector3): number;
  balls: Ball[];
  box: THREE.Box3;
}

const tmp = V();
const tmp2 = V();

/** an oriented box: world matrix (rigid) of its centre frame and half sizes */
function boxSolid(name: string, owner: string, tag: string, m: THREE.Matrix4, half: THREE.Vector3): Solid {
  const inv = m.clone().invert();
  const balls: Ball[] = [];
  // surface samples on a grid no coarser than ~4 cm (capped)
  const n = (h: number) => Math.min(6, Math.max(1, Math.ceil((2 * h) / 0.04)));
  const nx = n(half.x), ny = n(half.y), nz = n(half.z);
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++)
      for (let k = 0; k <= nz; k++) {
        const onX = i === 0 || i === nx, onY = j === 0 || j === ny, onZ = k === 0 || k === nz;
        if (!onX && !onY && !onZ) continue;
        balls.push({ c: V(-half.x + (2 * half.x * i) / nx, -half.y + (2 * half.y * j) / ny, -half.z + (2 * half.z * k) / nz).applyMatrix4(m), r: 0 });
      }
  const box = new THREE.Box3().setFromPoints(balls.map((b) => b.c));
  return {
    name,
    owner,
    tag,
    balls,
    box,
    sd(p) {
      const q = tmp.copy(p).applyMatrix4(inv);
      const dx = Math.abs(q.x) - half.x, dy = Math.abs(q.y) - half.y, dz = Math.abs(q.z) - half.z;
      const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
      return out + Math.min(Math.max(dx, dy, dz), 0);
    },
  };
}

/** an upright cylinder (local y axis) from y0 to y1 of radius r, in a rigid frame m */
function cylSolid(name: string, owner: string, tag: string, m: THREE.Matrix4, r: number, y0: number, y1: number): Solid {
  const inv = m.clone().invert();
  const balls: Ball[] = [];
  const nr = 12, ny = Math.max(1, Math.ceil((y1 - y0) / 0.03));
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i < nr; i++) {
      const a = (i / nr) * Math.PI * 2;
      balls.push({ c: V(Math.cos(a) * r, y0 + ((y1 - y0) * j) / ny, Math.sin(a) * r).applyMatrix4(m), r: 0 });
    }
  for (const y of [y0, y1]) for (const k of [0, 0.5]) balls.push({ c: V(k * r, y, 0).applyMatrix4(m), r: 0 });
  const box = new THREE.Box3().setFromPoints(balls.map((b) => b.c));
  const yc = (y0 + y1) / 2, hh = (y1 - y0) / 2;
  return {
    name,
    owner,
    tag,
    balls,
    box,
    sd(p) {
      const q = tmp.copy(p).applyMatrix4(inv);
      const dx = Math.hypot(q.x, q.z) - r, dy = Math.abs(q.y - yc) - hh;
      return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
    },
  };
}

/** a round cone: segment a → b, radius ra → rb (world) */
function capSolid(name: string, owner: string, tag: string, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, side?: 'L' | 'R'): Solid {
  const ab = b.clone().sub(a);
  const L2 = Math.max(1e-9, ab.lengthSq());
  const n = Math.min(10, Math.max(2, Math.ceil(Math.sqrt(L2) / 0.025)));
  const balls: Ball[] = [];
  for (let i = 0; i <= n; i++) balls.push({ c: a.clone().addScaledVector(ab, i / n), r: ra + ((rb - ra) * i) / n });
  const box = new THREE.Box3().setFromPoints([a, b]).expandByScalar(Math.max(ra, rb));
  return {
    name,
    owner,
    tag,
    side,
    balls,
    box,
    sd(p) {
      const u = Math.max(0, Math.min(1, tmp.copy(p).sub(a).dot(ab) / L2));
      return tmp2.copy(a).addScaledVector(ab, u).distanceTo(p) - (ra + (rb - ra) * u);
    },
  };
}

/** 26 unit directions (cube faces, edges, corners) for ellipsoid surface samples */
const DIRS: THREE.Vector3[] = [];
for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) DIRS.push(V(i, j, k).normalize());

/** an ellipsoid: centre, rotation, radii (world) */
function ellSolid(name: string, owner: string, tag: string, c: THREE.Vector3, q: THREE.Quaternion, r: THREE.Vector3): Solid {
  const qi = q.clone().invert();
  const balls: Ball[] = DIRS.map((d) => ({ c: V(d.x * r.x, d.y * r.y, d.z * r.z).applyQuaternion(q).add(c), r: 0 }));
  // an inner ball so a small part fully inside still registers
  const rmin = Math.min(r.x, r.y, r.z);
  balls.push({ c: c.clone(), r: rmin });
  const box = new THREE.Box3().setFromPoints(balls.map((b) => b.c));
  return {
    name,
    owner,
    tag,
    balls,
    box,
    sd(p) {
      const l = tmp.copy(p).sub(c).applyQuaternion(qi);
      const k0 = Math.hypot(l.x / r.x, l.y / r.y, l.z / r.z);
      const k1 = Math.hypot(l.x / (r.x * r.x), l.y / (r.y * r.y), l.z / (r.z * r.z));
      if (k0 < 1e-6) return -rmin;
      return (k0 * (k0 - 1)) / k1;
    },
  };
}

/** how deep two solids overlap (m, > 0) and where; -Infinity-ish when apart */
function depthOf(A: Solid, B: Solid, skipA?: (b: Ball) => boolean): { d: number; p: THREE.Vector3 } {
  let d = -1e9;
  let p: THREE.Vector3 | null = null;
  for (const b of A.balls) {
    if (skipA?.(b)) continue;
    const k = b.r - B.sd(b.c);
    if (k > d) {
      d = k;
      p = b.c;
    }
  }
  for (const b of B.balls) {
    const k = b.r - A.sd(b.c);
    if (k > d) {
      d = k;
      p = b.c;
    }
  }
  return { d, p: (p ?? A.box.getCenter(V())).clone() };
}

/** the gap (m) between a hand's solids and a solid: the smallest sd - r over the hand's balls */
function gapOf(hand: Solid[], S: Solid): { g: number; p: THREE.Vector3 } {
  let g = 1e9;
  let p = V();
  for (const h of hand)
    for (const b of h.balls) {
      const k = S.sd(b.c) - b.r;
      if (k < g) {
        g = k;
        p = b.c;
      }
    }
  return { g, p: p.clone() };
}

// ════════════════════════════════════════════════════════════ the cast's solids
interface CharRef {
  id: CharId;
  actor: string;
  root: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  head: THREE.Object3D;
  hands: Record<'L' | 'R', { frame: THREE.Object3D; bones: THREE.Bone[] }>;
  feet: Record<'L' | 'R', { g: THREE.Object3D; sole: THREE.Box3; shoe: THREE.Box3 }>;
  bind: Record<BoneName, [number, number, number]>;
}

/** find the toy characters under `group`: objects with a 'hips' Bone child */
function findCast(group: THREE.Object3D): CharRef[] {
  const out: CharRef[] = [];
  for (const root of group.children) {
    const hips = root.children.find((c) => (c as THREE.Bone).isBone && c.name === 'hips');
    if (!hips) continue;
    const named = /^toy-(june|felix|okafor|ada)$/.exec(root.name)?.[1] as CharId | undefined;
    const id = named ?? (Object.keys(DIMS) as CharId[]).find((k) => Math.abs(DIMS[k].S - root.scale.x) < 1e-4);
    if (!id) continue;
    const bones: Record<string, THREE.Bone> = {};
    for (const c of root.children) if ((c as THREE.Bone).isBone) bones[c.name] = c as THREE.Bone;
    const head = root.children.find((c) => c.children.some((m) => m.name === 'head'))!;
    const hands = {} as CharRef['hands'];
    for (const c of root.children) {
      const mesh = c.children.find((m) => m.name === 'handL' || m.name === 'handR');
      if (mesh) hands[mesh.name === 'handL' ? 'L' : 'R'] = { frame: c, bones: c.children.filter((b) => (b as THREE.Bone).isBone) as THREE.Bone[] };
    }
    const feetGroups = root.children.filter((c) => c.children.some((m) => m.name === 'sole'));
    const bb = (g: THREE.Object3D, name: string) => {
      const m = g.children.find((x) => x.name === name) as THREE.Mesh;
      m.geometry.computeBoundingBox();
      return m.geometry.boundingBox!.clone();
    };
    const J = bindJoints(id);
    // left foot first (character.ts builds L then R); check against the posed foot bones below
    const feet = {} as CharRef['feet'];
    const [f0, f1] = feetGroups;
    if (f0 && f1) {
      const dL = f0.position.distanceTo(bones.footL.position), dR = f0.position.distanceTo(bones.footR.position);
      const [gl, gr] = dL <= dR ? [f0, f1] : [f1, f0];
      feet.L = { g: gl, sole: bb(gl, 'sole'), shoe: bb(gl, 'shoe') };
      feet.R = { g: gr, sole: bb(gr, 'sole'), shoe: bb(gr, 'shoe') };
    }
    out.push({ id, actor: CAST[id], root, bones, head, hands, feet, bind: J });
  }
  return out;
}

const qWorld = (o: THREE.Object3D) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(o.matrixWorld));
const pWorld = (o: THREE.Object3D) => V().setFromMatrixPosition(o.matrixWorld);
const sWorld = (o: THREE.Object3D) => V().setFromMatrixScale(o.matrixWorld).x;
/** each face's bare head field (sculpt-face.ts headExact: the smooth union of its ellipsoids, head units), built once */
const HEAD_FIELD = new Map<CharId, (x: number, y: number, z: number) => number>();
/**
 * a hand into its own lower face (FACE_BLEND): the head's blended surface below the eye sockets (the mouth, lips, chin, jaw
 * and cheeks), as the sculpt draws it. The raw jaw, chin and cheek ellipsoids lie up to their blend radius (k, 3-5 cm)
 * inside it where they meet, so Felix's chin-rest fist in his lower lip (01 58.4-59.8, critic r17) showed no item.
 * `below`: the share of an eyeball's radius under the eyes' centre where the lower face starts (above it the cranium's
 * own check, with QA_TOL.head, judges an eye rub)
 */
export const FACE_BLEND = { below: 1 };
function lowerFaceSolid(c: CharRef): Solid {
  const F = FACE[c.id];
  let f = HEAD_FIELD.get(c.id);
  if (!f) HEAD_FIELD.set(c.id, (f = headExact(c.id)));
  const field = f;
  const k = sWorld(c.head);
  const inv = c.head.matrixWorld.clone().invert();
  const y0 = F.eye.y - F.eye.r * FACE_BLEND.below;
  const box = new THREE.Box3(V(-0.2, -0.05, -0.2), V(0.2, y0, 0.25)).applyMatrix4(c.head.matrixWorld);
  return {
    name: `${c.actor}.lowerFace`,
    owner: c.actor,
    tag: 'face',
    sd: (p: THREE.Vector3) => {
      const q = p.clone().applyMatrix4(inv);
      // (above the lower face: not this solid's)
      if (q.y > y0) return 1;
      return field(q.x, q.y, q.z) * k;
    },
    balls: [],
    box,
  };
}

/** the hand's solids (pixar-body's five-finger hand, hands.ts handCapsules): the palm's rods and every digit's segments,
 *  the last one to its tip, each tagged with its digit (the bone's name in HAND_BONES without its number: 'palm',
 *  'index', …, 'thumb'); hand-space capsules mapped by the frame, radii by its world scale */
function handSolids(c: CharRef, side: 'L' | 'R'): Solid[] {
  const h = c.hands[side];
  if (!h) return [];
  const M = h.frame.matrixWorld;
  const k = sWorld(h.frame);
  const who = c.actor;
  const out: Solid[] = [];
  for (const cap of handCapsules(h.bones, side === 'L')) {
    const s = capSolid(`${who}.hand${side}`, who, 'hand', cap.a.clone().applyMatrix4(M), cap.b.clone().applyMatrix4(M), cap.ra * k, cap.rb * k, side);
    s.digit = (HAND_BONES[cap.bone] ?? 'palm').replace(/\d+$/, '');
    out.push(s);
  }
  return out;
}

/** every solid of one character, posed (world) */
function castSolids(c: CharRef): Solid[] {
  const d = DIMS[c.id];
  const S = sWorld(c.root);
  const R = c.root.matrixWorld;
  const rq = qWorld(c.root);
  const who = c.actor;
  const jw = (b: string) => pWorld(c.bones[b]);
  const out: Solid[] = [];
  const hy = c.bind.hips[1];
  /** a bind-space point carried by bone b, in world */
  const carried = (b: BoneName, p: [number, number, number]) => {
    const bone = c.bones[b];
    const bp = c.bind[b];
    return V(p[0] - bp[0], p[1] - bp[1], p[2] - bp[2]).applyQuaternion(bone.quaternion).add(bone.position).applyMatrix4(R);
  };
  const ell = (name: string, b: BoneName, cen: [number, number, number], r: [number, number, number]) =>
    out.push(ellSolid(`${who}.${name}`, who, 'torso', carried(b, cen), rq.clone().multiply(c.bones[b].quaternion), V(r[0] * S, r[1] * S, r[2] * S)));
  ell('pelvis', 'hips', [0, hy + 0.012, -0.006], d.pelvis);
  ell('waist', 'spine', [0, hy + d.spine + 0.004, -0.006], d.waist);
  if (d.belly > 0) ell('belly', 'spine', [0, hy + d.spine - 0.004, d.waist[2] * 0.35], [d.waist[0] * 0.86, 0.072, d.waist[2] * 0.6 + d.belly]);
  ell('chest', 'chest', [0, hy + d.chest + 0.006, -0.006], d.chestR);
  // the cranium (head space)
  {
    const F = FACE[c.id].cranium;
    const k = sWorld(c.head);
    out.push(ellSolid(`${who}.head`, who, 'head', V(...F.c).applyMatrix4(c.head.matrixWorld), qWorld(c.head), V(F.r[0] * k, F.r[1] * k, F.r[2] * k)));
  }
  out.push(capSolid(`${who}.neck`, who, 'neck', jw('neck'), jw('head'), d.neckR * 0.85 * S, d.neckR * 0.8 * S));
  for (const s of ['L', 'R'] as const) {
    out.push(capSolid(`${who}.upper${s}`, who, 'upper', jw(`upper${s}`), jw(`fore${s}`), d.upperR * S, (d.upperR - 0.002) * S, s));
    out.push(capSolid(`${who}.fore${s}`, who, 'fore', jw(`fore${s}`), jw(`hand${s}`), (d.upperR - 0.003) * S, d.wristR * S, s));
    out.push(capSolid(`${who}.thigh${s}`, who, 'thigh', jw(`thigh${s}`), jw(`shin${s}`), d.thighR * S, d.kneeR * S, s));
    out.push(capSolid(`${who}.shin${s}`, who, 'shin', jw(`shin${s}`), jw(`foot${s}`), d.kneeR * S, d.ankleR * S, s));
    out.push(...handSolids(c, s));
    const f = c.feet[s];
    if (f) {
      const bb = f.shoe.clone().union(f.sole);
      const cen = bb.getCenter(V()), half = bb.getSize(V()).multiplyScalar(0.45);
      const m = f.g.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(cen.x, cen.y, cen.z));
      const k = sWorld(f.g);
      const rq2 = qWorld(f.g);
      const mm = new THREE.Matrix4().compose(V().setFromMatrixPosition(m), rq2, V(1, 1, 1));
      out.push(boxSolid(`${who}.foot${s}`, who, 'foot', mm, half.multiplyScalar(k)));
      out[out.length - 1].side = s;
    }
  }
  return out;
}

/** a foot's sole: the lowest and highest of its four bottom corners (world y) and the bottom's centre */
function soleOf(c: CharRef, s: 'L' | 'R') {
  const f = c.feet[s];
  if (!f) return null;
  const b = f.sole;
  let lo = 1e9, hi = -1e9;
  const cen = V();
  for (const x of [b.min.x, b.max.x])
    for (const z of [b.min.z, b.max.z]) {
      const p = V(x, b.min.y, z).applyMatrix4(f.g.matrixWorld);
      lo = Math.min(lo, p.y);
      hi = Math.max(hi, p.y);
      cen.add(p);
    }
  return { y: lo, hi, c: cen.multiplyScalar(1 / 4) };
}

// ════════════════════════════════════════════════════════════ the set's solids
/** what the QA reads from the KitchenSet (set.ts) */
export interface QAHost {
  root: THREE.Group;
  pr: { props: Record<string, { obj: THREE.Group }>; lid: THREE.Group; plate: THREE.Object3D };
  room: { doorPivot: THREE.Group; sashPivot: THREE.Group; pull: THREE.Group };
  kitchen: { freezerPivot: THREE.Group };
  furniture: { chairs: Record<'chair-june' | 'chair-felix', THREE.Group> };
  /** the last StageFrame the set was updated with, and the grips it was handed that sub-frame */
  qaFrame?: StageFrame | { t: number; state: StageFrame['state']; scene?: StageFrame['scene'] };
  qaHeld?: Map<string, THREE.Matrix4 | null>;
}

const box3 = (name: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tag = 'set') =>
  boxSolid(name, 'set', tag, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), V((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2));

/** the static set (built once) */
function staticSet(): Solid[] {
  const T = TABLE;
  const out: Solid[] = [];
  out.push(box3('table top', T.rect[0], T.top - T.thick, T.rect[1], T.rect[2], T.top, T.rect[3], 'table'));
  for (const a of tableAprons()) out.push(box3('table apron', a.x0, a.y0, a.z0, a.x1, a.y1, a.z1, 'table'));
  for (const l of tableLegs()) out.push(capSolid('table leg', 'set', 'table', l.foot, l.top, l.rFoot * 0.95, l.rTop * 0.95));
  const K = KITCHEN;
  out.push(box3('counter', K.x0, 0, ROOM.back, K.stove.x1, K.counterTop, K.zFront, 'counter'));
  const F = K.fridge;
  out.push(box3('fridge', F.x0, 0, F.z0, F.x1, F.freezerY, F.z1, 'fridge'));
  // the freezer cabinet: its walls (the compartment is open when its door is)
  out.push(box3('freezer cabinet', F.x0, F.freezerY, F.z0, F.x0 + 0.03, F.h, F.z1 - 0.05, 'fridge'));
  out.push(box3('freezer cabinet', F.x1 - 0.03, F.freezerY, F.z0, F.x1, F.h, F.z1 - 0.05, 'fridge'));
  out.push(box3('freezer cabinet', F.x0, F.h - 0.04, F.z0, F.x1, F.h, F.z1 - 0.05, 'fridge'));
  out.push(box3('freezer cabinet', F.x0, F.freezerY, F.z0, F.x1, F.h, F.z0 + 0.3, 'fridge'));
  const Dh = DRESSING.hood;
  out.push(box3('hood', Dh.x0, Dh.y0, Dh.z0, Dh.x1, Dh.y1, Dh.z1, 'counter'));
  const Ds = DRESSING.shelf;
  out.push(box3('shelf', Ds.x0, Ds.y - 0.03, Ds.z0, Ds.x1, Ds.y, Ds.z1, 'counter'));
  const H: Record<string, number> = { radiator: DRESSING.radiator.y1, sideboard: DRESSING.sideboard.h, bookcase: DRESSING.bookcase.h, bench: DRESSING.bench.h, plant: DRESSING.plant.h };
  for (const o of OBSTACLES) if (H[o.name] !== undefined) out.push(box3(o.name, o.rect[0], 0, o.rect[1], o.rect[2], H[o.name], o.rect[3], 'furniture'));
  // the sill in the window
  out.push(box3('sill', WINDOW.x0 - 0.06, WINDOW.y0 - 0.03, ROOM.back - 0.2, WINDOW.x1 + 0.06, WINDOW.y0, ROOM.back + 0.06, 'window'));
  // walls with their openings (the front door, the hall doorway, the window's reveal): the side and front walls are
  // ROOM.wallThick, the outside (back) wall ROOM.backThick; the landing and the hall lie beyond them
  const wt = ROOM.wallThick, bt = ROOM.backThick, C = ROOM.ceiling;
  out.push(box3('right wall', ROOM.right, 0, ROOM.back - bt, ROOM.right + wt, C, DOOR.z0, 'wall'));
  out.push(box3('right wall', ROOM.right, 0, DOOR.z1, ROOM.right + wt, C, ROOM.front + wt, 'wall'));
  out.push(box3('door head', ROOM.right, DOOR.height, DOOR.z0, ROOM.right + wt, C, DOOR.z1, 'wall'));
  out.push(box3('left wall', ROOM.left - wt, 0, ROOM.back - bt, ROOM.left, C, DOORWAY.z0, 'wall'));
  out.push(box3('left wall', ROOM.left - wt, 0, DOORWAY.z1, ROOM.left, C, ROOM.front + wt, 'wall'));
  out.push(box3('front wall', ROOM.left - wt, 0, ROOM.front, ROOM.right + wt, C, ROOM.front + wt, 'wall'));
  out.push(box3('back wall', ROOM.left - wt, 0, ROOM.back - bt, WINDOW.x0, C, ROOM.back, 'wall'));
  out.push(box3('back wall', WINDOW.x1, 0, ROOM.back - bt, ROOM.right + wt, C, ROOM.back, 'wall'));
  out.push(box3('back wall', WINDOW.x0, 0, ROOM.back - bt, WINDOW.x1, WINDOW.y0, ROOM.back, 'wall'));
  out.push(box3('back wall', WINDOW.x0, WINDOW.y1, ROOM.back - bt, WINDOW.x1, C, ROOM.back, 'wall'));
  // the fixed panes (everything but the casement): the glass plane
  const gz = WINDOW.glassZ;
  const sx0 = WINDOW.sash.x0, sx1 = WINDOW.sash.x1;
  out.push(box3('window glass', WINDOW.x0, WINDOW.y0, gz - 0.03, sx0, WINDOW.y1, gz + 0.01, 'window'));
  out.push(box3('window glass', sx1, WINDOW.y0, gz - 0.03, WINDOW.x1, WINDOW.y1, gz + 0.01, 'window'));
  out.push(box3('window glass', sx0, WINDOW.sash.y1, gz - 0.03, sx1, WINDOW.y1, gz + 0.01, 'window'));
  return out;
}

/** the props' collision shapes, in prop space (set-props.ts builds them; origins at their bases) */
type Shape = { k: 'box'; c: [number, number, number]; h: [number, number, number] } | { k: 'cyl'; r: number; y0: number; y1: number };
const PROP_SHAPES: Record<string, Shape[]> = {
  letter: [{ k: 'box', c: [0, 0.1485, 0.002], h: [0.105, 0.1485, 0.004] }],
  box: [{ k: 'box', c: [0, 0.11, 0], h: [0.18, 0.11, 0.14] }],
  glass: [{ k: 'cyl', r: 0.037, y0: 0, y1: 0.115 }],
  phone: [{ k: 'box', c: [0, 0.0045, 0], h: [0.037, 0.0045, 0.0775] }],
  mug: [{ k: 'cyl', r: 0.043, y0: 0, y1: 0.1 }, { k: 'box', c: [0.062, 0.052, 0], h: [0.018, 0.028, 0.007] }],
  mug2: [{ k: 'cyl', r: 0.043, y0: 0, y1: 0.1 }, { k: 'box', c: [0.062, 0.052, 0], h: [0.018, 0.028, 0.007] }],
  sandwich: [{ k: 'box', c: [-0.01, 0.025, 0], h: [0.052, 0.025, 0.05] }],
  carton: [{ k: 'cyl', r: 0.052, y0: 0, y1: 0.11 }],
  spoon: [{ k: 'box', c: [0, 0.002, -0.006], h: [0.013, 0.005, 0.085] }],
  // (and its handle, the arch over the top it's carried by (set-props.ts: a half torus of radius 0.075, tube 0.011, at y
  // 0.185 in the x-y plane): its top bar, where the grip is, and its two legs; without it a hand on the handle read as
  // floating 5 cm over the body, toy-cast: 14 at 0-1.13 s)
  kettle: [
    { k: 'cyl', r: 0.104, y0: 0, y1: 0.172 },
    { k: 'box', c: [0, 0.253, 0], h: [0.048, 0.019, 0.011] },
    { k: 'box', c: [0.064, 0.215, 0], h: [0.016, 0.032, 0.011] },
    { k: 'box', c: [-0.064, 0.215, 0], h: [0.016, 0.032, 0.011] },
  ],
  laptop: [{ k: 'box', c: [0, 0.0065, 0], h: [0.16, 0.0065, 0.11] }],
};
/** containers that hold a drink (or might): upright unless someone drinks */
const CONTAINERS = ['glass', 'mug', 'mug2', 'carton', 'kettle'];

function shapeSolids(name: string, owner: string, tag: string, m: THREE.Matrix4, shapes: Shape[]): Solid[] {
  return shapes.map((s) =>
    s.k === 'box' ? boxSolid(name, owner, tag, m.clone().multiply(new THREE.Matrix4().makeTranslation(...s.c)), V(...s.h)) : cylSolid(name, owner, tag, m, s.r, s.y0, s.y1),
  );
}

/** a world-visible object (every ancestor visible) */
function shown(o: THREE.Object3D | null): boolean {
  for (let x = o; x; x = x.parent) if (!x.visible) return false;
  return true;
}

// ════════════════════════════════════════════════════════════ the probe
export interface QARecord {
  t: number;
  kind: string;
  /** the two parties, e.g. 'FELIX.foreR' and 'table top' */
  a: string;
  b: string;
  /** how bad (m for overlaps and gaps, rad for tilts, openness for doors, m/s for slides) */
  depth: number;
  /** where (world) */
  p: [number, number, number];
  /** a direction to look from (world) for a close-up */
  view?: [number, number, number];
  note?: string;
}

interface Api {
  fast: boolean;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number } | null;
  mark: [number, number, number] | null;
  label: string;
  scan(t0: number, t1: number, fps: number): Promise<QARecord[]>;
  /** continuity (jump, cam-jump): every output frame in [t0, t1] posed at the renderer's sub-frames; `tag` goes on each record */
  jumps(t0: number, t1: number, tag?: string): Promise<QARecord[]>;
  probe(t: number): QARecord[];
  /** skin-through: an ID pass of the shot every 1/fps s in [t0, t1]; `tag` goes on each record; `seen` counts each actor's
   *  frames on screen by view (back = the lens over 135° from their chest's front, behind = 90-135°, side, front) */
  skin(t0: number, t1: number, fps: number, tag?: string, what?: { skin?: boolean; eyes?: boolean; face?: boolean }): Promise<{ recs: QARecord[]; seen: Record<string, Record<string, number>> }>;
  /** the eye pass's raw counts at t: per eye, its iris and white px in view, the iris px the ball leaves to the lens, a
   *  face-on iris disc's px, and the eye's turn in its socket (rad) */
  eyes(t: number): Promise<{ eye: string; I: number; W: number; I0: number; px: number; yaw: number; pitch: number }[]>;
  info(): { cast: string[]; props: string[]; duration?: number };
  /** skin parity (tools/toyqa/skinpar.mts): at t (posed fast), each actor's cheeks, nose and the face's height on the shot's
   *  frame (u, v from the top left, 0..1), each point's facing (its normal · the way to the lens), and the shot */
  cheeks(t: number): Promise<{ shot: string; aspect: number; actors: { actor: string; id: string; faceH: number; pts: Record<string, { u: number; v: number; facing: number }> }[] }>;
  /** debug (tools/toyqa/lipview.mts): at t, each figure's lip-cross view (FACE_QA.lip*) as rows top-down ('U' the upper lip,
   *  'L' the lower, '.' the rest of the face, 'b' a back face, ' ' nothing), each column's cross depth (m), and a camera
   *  straight in front of the mouth for a close-up (&toycam=pos,target,fov) */
  lipView(t: number): Promise<{ actor: string; rows: string[]; pxM: number; cols: number[]; both: number; crossed: number; worst: number; cam: number[] }[]>;
  /** debug: at t, each figure's garment meshes with their per-vertex part counts, and its ID-pass pixels by piece and part */
  idStats(t: number): Promise<Record<string, unknown>>;
  /** the shot's camera at each of `ts` (posed fast): position, orientation, fov, aspect, and the shot (kind, subject) */
  camAt(ts: number[]): Promise<{ t: number; pos: number[]; quat: number[]; fov: number; aspect: number; shot: string }[]>;
  shot(cin: Cinema): void;
}

declare global {
  interface Window {
    __toyQA?: Api;
  }
}

const OPENING_OBJ = (h: QAHost): Record<Opening, THREE.Object3D> => ({ door: h.room.doorPivot, window: h.room.sashPivot, freezer: h.kitchen.freezerPivot });

/** attach the QA to a KitchenSet (set.ts does it with ?toyqa=1) */
export function attachQA(host: QAHost, cin: Cinema) {
  const q = new URLSearchParams(location.search);
  const num = (s: string | null) => (s ? s.split(',').map(Number) : null);
  const qc = num(q.get('qacam'));
  const qm = num(q.get('qamark'));
  const api: Api = {
    fast: false,
    cam: qc && qc.length >= 6 ? { pos: [qc[0], qc[1], qc[2]], target: [qc[3], qc[4], qc[5]], fov: qc[6] ?? 30 } : null,
    mark: qm && qm.length >= 3 ? [qm[0], qm[1], qm[2]] : null,
    label: q.get('qalabel') ?? '',
    scan,
    jumps,
    probe,
    skin,
    async eyes(t: number) {
      const wasFast = api.fast;
      api.fast = true;
      try {
        await window.__render(t);
        const group = host.root.parent ?? host.root;
        group.updateMatrixWorld(true);
        cast ??= findCast(group);
        const on = cast.filter((c) => shown(c.root));
        return eyePass(on).map((r) => ({ eye: `${r.eye.actor}.eye${r.eye.side}`, I: r.I, W: r.W, I0: r.I0, px: +r.px.toFixed(1), yaw: +r.eye.ball.rotation.y.toFixed(3), pitch: +r.eye.ball.rotation.x.toFixed(3) }));
      } finally {
        api.fast = wasFast;
      }
    },
    async camAt(ts: number[]) {
      const wasFast = api.fast;
      api.fast = true;
      const out: { t: number; pos: number[]; quat: number[]; fov: number; aspect: number; shot: string }[] = [];
      try {
        for (const t of ts) {
          await window.__render(t);
          const c = cin.camera as THREE.PerspectiveCamera;
          const sh = (host.qaFrame as StageFrame | undefined)?.shot;
          out.push({ t, pos: c.position.toArray(), quat: c.quaternion.toArray(), fov: cin.lens.fov, aspect: c.aspect, shot: sh ? `${sh.kind}|${sh.subject ?? ''}` : '' });
        }
        return out;
      } finally {
        api.fast = wasFast;
      }
    },
    async lipView(t: number) {
      const wasFast = api.fast;
      api.fast = true;
      try {
        await window.__render(t);
        const group = host.root.parent ?? host.root;
        group.updateMatrixWorld(true);
        cast ??= findCast(group);
        const res: { actor: string; rows: string[]; pxM: number; cols: number[]; both: number; crossed: number; worst: number; cam: number[] }[] = [];
        for (const c of cast.filter((x) => shown(x.root))) {
          const X = lipFront(c);
          if (!X) continue;
          const { L } = X;
          const rows: string[] = [];
          for (let y = L.h - 1; y >= 0; y--) {
            let r = '';
            for (let x = 0; x < L.w; x++) {
              const k = y * L.w + x;
              r += !L.code[k] ? ' ' : !L.front[k] ? 'b' : L.lip[k] === 1 ? 'U' : L.lip[k] === -1 ? 'L' : '.';
            }
            rows.push(r);
          }
          const F = FACE[c.id];
          // (the camera aims at the mouth's own surface, the nearest face pixel of the view's middle columns, so it's in focus)
          let zc = Infinity;
          for (let y = 0; y < L.h; y++) for (let x = (L.w >> 1) - 3; x <= (L.w >> 1) + 3; x++) if (L.code[y * L.w + x]) zc = Math.min(zc, L.z[y * L.w + x]);
          const P = V(0, F.mouth.y, Number.isFinite(zc) ? 0.25 - zc : 0.15).applyMatrix4(c.head.matrixWorld);
          const fwd = V(0, 0, 1).transformDirection(c.head.matrixWorld);
          const pos = P.clone().addScaledVector(fwd, LIP_CLOSE.dist);
          const r3 = (v: number) => +v.toFixed(4);
          res.push({ actor: c.actor, rows, pxM: X.pxM, cols: X.cols.map((d) => +(d * 1000).toFixed(2)), both: X.both, crossed: X.crossed, worst: X.worst, cam: [...pos.toArray(), ...P.toArray(), LIP_CLOSE.fov].map(r3) });
        }
        return res;
      } finally {
        api.fast = wasFast;
      }
    },
    async idStats(t: number) {
      const wasFast = api.fast;
      api.fast = true;
      try {
        await window.__render(t);
        const group = host.root.parent ?? host.root;
        group.updateMatrixWorld(true);
        cast ??= findCast(group);
        const on = cast.filter((c) => shown(c.root));
        const res: Record<string, unknown> = {};
        const { code, part } = idPass(on);
        on.forEach((c, ai) => {
          const meshes: Record<string, unknown> = {};
          c.root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh || !['outer', 'top'].includes(m.name)) return;
            const a = m.geometry.getAttribute('part');
            let ones = 0;
            if (a) for (let i = 0; i < a.count; i++) if (a.getX(i) > 0.5) ones++;
            meshes[m.name] = a ? { verts: a.count, part1: ones } : 'no part attribute';
          });
          const px: Record<string, number> = {};
          const lo = (ai + 1) * 1000;
          for (let k = 0; k < code.length; k++) {
            if (code[k] < lo || code[k] >= lo + 1000) continue;
            const key = `${PIECES[(code[k] % 100) - 1] ?? 'rest'}:${part[k]}`;
            px[key] = (px[key] ?? 0) + 1;
          }
          res[c.actor] = { meshes, px };
        });
        return res;
      } finally {
        api.fast = wasFast;
      }
    },
    info: () => ({ cast: findCast(host.root.parent ?? host.root).map((c) => c.actor), props: Object.keys(host.pr.props) }),
    async cheeks(t: number) {
      const wasFast = api.fast;
      api.fast = true;
      try {
        await window.__render(t);
        const group = host.root.parent ?? host.root;
        group.updateMatrixWorld(true);
        cast ??= findCast(group);
        const cam = cin.camera as THREE.PerspectiveCamera;
        cam.updateMatrixWorld(true);
        const o = V().setFromMatrixPosition(cam.matrixWorld);
        const qi = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(cam.matrixWorld)).invert();
        const tanV = Math.tan((cin.lens.fov * Math.PI) / 360), tanH = tanV * cam.aspect;
        const uv = (p: THREE.Vector3) => {
          const v = p.clone().sub(o).applyQuaternion(qi);
          return v.z > -0.05 ? { u: NaN, v: NaN } : { u: 0.5 + v.x / -v.z / tanH / 2, v: 0.5 - v.y / -v.z / tanV / 2 };
        };
        const sh = (host.qaFrame as StageFrame | undefined)?.shot;
        const actors = cast.filter((c) => shown(c.root)).map((c) => {
          const F = FACE[c.id];
          const pts: Record<string, { u: number; v: number; facing: number }> = {};
          for (const x of facePoints(c)) pts[x.name] = { ...uv(x.p), facing: +x.n.dot(o.clone().sub(x.p).normalize()).toFixed(3) };
          const top = uv(V(F.cranium.c[0], F.cranium.c[1] + F.cranium.r[1], F.cranium.c[2]).applyMatrix4(c.head.matrixWorld));
          const chin = uv(V(F.chin.c[0], F.chin.c[1] - F.chin.r[1], F.chin.c[2]).applyMatrix4(c.head.matrixWorld));
          return { actor: c.actor, id: c.id, faceH: Math.abs(top.v - chin.v), pts };
        });
        return { shot: sh ? `${sh.kind}|${sh.subject ?? ''}` : '', aspect: cam.aspect, actors };
      } finally {
        api.fast = wasFast;
      }
    },
    shot(c: Cinema) {
      if (!api.cam) return;
      c.shot(V(...api.cam.pos), V(...api.cam.target), { fov: api.cam.fov, aperture: 0 });
    },
  };
  window.__toyQA = api;

  // the marker: a magenta ring and cross drawn over everything, at api.mark
  const marker = new THREE.Group();
  {
    const m = new THREE.LineBasicMaterial({ color: 0xff2bd6, depthTest: false, transparent: true });
    const ring = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => V(Math.cos((i / 48) * Math.PI * 2) * 0.035, Math.sin((i / 48) * Math.PI * 2) * 0.035, 0)));
    for (const rot of [V(0, 0, 0), V(Math.PI / 2, 0, 0), V(0, Math.PI / 2, 0)]) {
      const l = new THREE.Line(ring, m);
      l.rotation.setFromVector3(rot);
      l.renderOrder = 999;
      marker.add(l);
    }
    const cross = new THREE.BufferGeometry().setFromPoints([V(-0.06, 0, 0), V(0.06, 0, 0), V(0, -0.06, 0), V(0, 0.06, 0), V(0, 0, -0.06), V(0, 0, 0.06)]);
    const ls = new THREE.LineSegments(cross, m);
    ls.renderOrder = 999;
    marker.add(ls);
    marker.visible = false;
    marker.name = 'qa-marker';
    host.root.add(marker);
  }

  // fast mode: an output frame poses its last sub-frame only and renders nothing; the label goes on the HUD
  // (the continuity scan poses every sub-frame as the renderer does, and reads each: subHook)
  let subHook: ((sub: SubFrame) => void) | null = null;
  const orig = cin.frame.bind(cin);
  cin.frame = (t: number, update: (sub: SubFrame) => void, hud?: () => void) => {
    if (api.fast && subHook) {
      const n = Math.max(1, cin.samples | 0);
      for (let k = 0; k < n; k++) {
        const sub = { t: t + ((k + 0.5) / n - 0.5) * (cin.shutter / cin.fps), frameT: t, k, n };
        update(sub);
        subHook(sub);
      }
      return;
    }
    if (api.fast) {
      update({ t, frameT: t, k: 0, n: 1 });
      return;
    }
    marker.visible = !!api.mark;
    if (api.mark) marker.position.set(...api.mark);
    orig(t, update, () => {
      hud?.();
      if (api.label) {
        const c = cin.hud;
        c.save();
        c.font = '600 26px system-ui, sans-serif';
        c.textBaseline = 'top';
        c.lineWidth = 5;
        c.strokeStyle = 'rgba(0,0,0,0.85)';
        c.fillStyle = '#ffffff';
        api.label.split('\n').forEach((line, i) => {
          c.strokeText(line, 24, 20 + i * 32);
          c.fillText(line, 24, 20 + i * 32);
        });
        c.restore();
      }
    });
  };

  const SET = staticSet();
  // the room's solids for the camera checks (set-layout SOLIDS: the furniture with the coats and the pendant; the
  // chairs come live from the scene)
  // (the freezer's swing is a keep-out for the camera, not a thing: the live leaf stands for it)
  const CAM_SET: Solid[] = SOLIDS.filter((o) => !o.name.startsWith('chair') && o.name !== 'freezer-swing').map((o) => box3(o.name, o.rect[0], o.y0, o.rect[1], o.rect[2], o.y1, o.rect[3], 'set'));
  let cast: CharRef[] | null = null;
  /** when each prop was last let go of, and by whose hand */
  const letGo = new Map<string, { t: number; who: string; side: 'L' | 'R' }>();
  let prev: { t: number; feet: Record<string, { y: number; c: THREE.Vector3 }>; open: Record<Opening, number>; props?: Record<string, { p: THREE.Vector3; q: THREE.Quaternion; held: { who: string; side: 'L' | 'R' } | null }> } | null = null;

  /** changes of an opening (or the lamp) seen so far (each is judged once, at its own `since`) */
  const seenSince = new Set<string>();
  const pendingSince: { o: Opening | 'lamp'; since: number; by?: string }[] = [];

  async function scan(t0: number, t1: number, fps: number) {
    const out: QARecord[] = [];
    prev = null;
    for (let i = 0; ; i++) {
      const t = t0 + i / fps;
      if (t > t1 + 1e-6) break;
      await window.__render(t);
      out.push(...probe(t));
      // every door / window / freezer change (and the lamp's) is judged at the moment it lands (the PropState's
      // `since`: the hand on the handle or the cord, or the push on the leaf), and a tenth of a second after,
      // wherever the samples fall
      for (const pend of pendingSince.splice(0)) {
        let best: ReturnType<typeof worked> | null = null;
        for (const dt of [0, 0.1]) {
          await window.__render(pend.since + dt);
          const w = pend.o === 'lamp' ? workedLamp() : worked(pend.o);
          if (!best || w.d < best.d) best = w;
        }
        if (!best) continue;
        const lim = best.push ? QA_TOL.push : QA_TOL.reach;
        if (best.d > lim)
          out.push({
            t: +pend.since.toFixed(3),
            kind: 'unoperated',
            a: pend.o,
            b: pend.by ? `by ${pend.by}` : 'nobody',
            depth: +best.d.toFixed(4),
            p: [+best.p.x.toFixed(3), +best.p.y.toFixed(3), +best.p.z.toFixed(3)],
            note:
              pend.o === 'lamp'
                ? `the lamp switched with no hand on its cord${pend.by ? '' : ' (a bare @set lamp: use @do NAME switch lamp)'}: the nearest hand is ${(best.d * 100).toFixed(0)} cm off${best.who ? ` (${best.who})` : ''}`
                : best.push
                  ? `${pend.o} pushed shut with nobody on the leaf when it lands: the nearest part is ${(best.d * 100).toFixed(0)} cm off${best.who ? ` (${best.who})` : ''}`
                  : `${pend.o} worked with no hand on a handle when it lands: the nearest hand is ${(best.d * 100).toFixed(0)} cm off${best.who ? ` (${best.who})` : ''}`,
          });
      }
    }
    return out;
  }

  // ── continuity: the renderer's sub-frames (JUMP_TOL) ──
  /** one sub-frame's tracked points (world) and camera */
  interface JSample {
    t: number;
    frameT: number;
    k: number;
    /** the shot on screen (a change between frames is a cut) */
    shot: string;
    /** point key → [x, y, z, class index]; owner groups the parts into one record */
    pts: Map<string, { p: THREE.Vector3; cls: string; owner: string; part: string; label: string }>;
    cam: { p: THREE.Vector3; q: THREE.Quaternion; fov: number; focus: number } | null;
    /** the actors walking at this sub-frame (face-away) */
    walking: Set<string>;
    /** strobe: the points that show on screen (world), with the face's normal where the point is on it */
    st: Map<string, { p: THREE.Vector3; owner: string; part: string; n?: THREE.Vector3; g?: number }>;
  }
  /** a prop's box in its own space (from its meshes) */
  const propBox = new Map<string, THREE.Box3>();
  function strobePoints(): JSample['st'] {
    const st: JSample['st'] = new Map();
    /** n: the surface's normal there; it counts while n · (the way to the lens) > -g (g 0: turned to the lens) */
    const put = (owner: string, part: string, p: THREE.Vector3, n?: THREE.Vector3, g = 0) => st.set(`${owner}|${part}`, { p, owner, part, n, g });
    for (const c of cast ?? []) {
      if (!shown(c.root)) continue;
      const who = c.actor;
      const F = FACE[c.id];
      const hm = c.head.matrixWorld;
      const hq = qWorld(c.head);
      const ells = [F.cranium, F.jaw, F.chin, F.cheek, { c: [-F.cheek.c[0], F.cheek.c[1], F.cheek.c[2]] as [number, number, number], r: F.cheek.r }];
      const front = (x: number, y: number) => {
        let z = -Infinity;
        let n = V(0, 0, 1);
        for (const e of ells) {
          const u = 1 - ((x - e.c[0]) / e.r[0]) ** 2 - ((y - e.c[1]) / e.r[1]) ** 2;
          if (u <= 0) continue;
          const zz = e.c[2] + e.r[2] * Math.sqrt(u);
          if (zz > z) {
            z = zz;
            n = V((x - e.c[0]) / e.r[0] ** 2, (y - e.c[1]) / e.r[1] ** 2, (zz - e.c[2]) / e.r[2] ** 2).normalize();
          }
        }
        return { z, n };
      };
      const facePts: [string, number, number][] = [
        ['eyeL', F.eye.x, F.eye.y],
        ['eyeR', -F.eye.x, F.eye.y],
        ['browL', F.brow.x, F.brow.y],
        ['browR', -F.brow.x, F.brow.y],
        ['nose', 0, F.nose.y],
        ['mouth', 0, F.mouth.y],
        ['chin', 0, F.chin.c[1]],
      ];
      for (const [part, x, y] of facePts) {
        const { z, n } = front(x, y);
        if (z === -Infinity) continue;
        put(who, part, V(x, y, z).applyMatrix4(hm), n.applyQuaternion(hq));
      }
      // the head's outline: points on the cranium and the ears, each with its normal (it counts turned to the lens, or
      // edge-on to it: on the outline)
      const cr = F.cranium;
      const hp = (part: string, p: [number, number, number], n: [number, number, number]) => put(who, part, V(...p).applyMatrix4(hm), V(...n).applyQuaternion(hq), 0.2);
      hp('crown', [cr.c[0], cr.c[1] + cr.r[1], cr.c[2]], [0, 1, 0]);
      hp('back of the head', [cr.c[0], cr.c[1], cr.c[2] - cr.r[2]], [0, 0, -1]);
      hp('head side L', [cr.c[0] + cr.r[0], cr.c[1], cr.c[2]], [1, 0, 0]);
      hp('head side R', [cr.c[0] - cr.r[0], cr.c[1], cr.c[2]], [-1, 0, 0]);
      hp('ear L', [...F.ear.c], [1, 0, 0]);
      hp('ear R', [-F.ear.c[0], F.ear.c[1], F.ear.c[2]], [-1, 0, 0]);
      for (const sd of ['L', 'R'] as const) {
        put(who, `wrist${sd}`, pWorld(c.bones[`hand${sd}`]));
        const hd = c.hands[sd];
        if (hd) put(who, `fingers${sd}`, V(0, 0, PALM.len).applyMatrix4(hd.frame.matrixWorld));
      }
    }
    for (const [name, rig] of Object.entries(host.pr.props)) {
      if (!host.qaHeld?.get(name) || !shown(rig.obj)) continue;
      rig.obj.updateWorldMatrix(true, true);
      let b = propBox.get(name);
      if (!b) {
        b = new THREE.Box3();
        const inv = rig.obj.matrixWorld.clone().invert();
        rig.obj.traverse((o) => {
          const m = o as THREE.Mesh;
          // (not its effects: the kettle's steam plane made it 0.73 m tall, toy-cast; userData.fx)
          if (!m.isMesh || !m.geometry || m.userData.fx) return;
          m.geometry.computeBoundingBox();
          b!.union(m.geometry.boundingBox!.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
        });
        propBox.set(name, b);
      }
      if (b.isEmpty()) continue;
      for (let i = 0; i < 8; i++) put(name, `corner ${i}`, V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(rig.obj.matrixWorld));
    }
    return st;
  }

  /** how far along the ray (o, d) the set stands: the room's far side (walls, floor, ceiling; the camera-side wall hides
   *  itself) or the first piece of furniture; Infinity when the ray misses the room (the exterior) */
  function setDepth(o: THREE.Vector3, d: THREE.Vector3): number {
    const room = new THREE.Box3(V(ROOM.left, 0, ROOM.back), V(ROOM.right, ROOM.ceiling, ROOM.front));
    let t0 = 0;
    let t1 = Infinity;
    for (const k of ['x', 'y', 'z'] as const) {
      const inv = 1 / (d[k] || 1e-9);
      let a = (room.min[k] - o[k]) * inv;
      let c = (room.max[k] - o[k]) * inv;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
    }
    // (outside the room, the exterior look's own depths when it's on: the street, the buildings)
    if (t0 > t1 || !isFinite(t1)) return (window as unknown as { __strobeDepth?: (o: THREE.Vector3, d: THREE.Vector3) => number }).__strobeDepth?.(o, d) ?? Infinity;
    let t = t1;
    for (const s of CAM_SET) {
      const b = s.box;
      let e0 = 0;
      let e1 = t;
      let hit = true;
      for (const k of ['x', 'y', 'z'] as const) {
        const inv = 1 / (d[k] || 1e-9);
        let a = (b.min[k] - o[k]) * inv;
        let c = (b.max[k] - o[k]) * inv;
        if (a > c) [a, c] = [c, a];
        e0 = Math.max(e0, a);
        e1 = Math.min(e1, c);
        if (e0 > e1) {
          hit = false;
          break;
        }
      }
      if (hit && e0 > 0.05) t = Math.min(t, e0);
    }
    return t;
  }

  /** strobe: the screen steps between neighbouring sub-frames of one frame over STROBE_TOL.px (one record per owner and frame) */
  function analyseStrobe(S: JSample[], tag: string): QARecord[] {
    const out: QARecord[] = [];
    const aspect = (cin.camera as THREE.PerspectiveCamera).aspect;
    const W = aspect >= 1 ? STROBE_TOL.out : Math.round(STROBE_TOL.out * aspect);
    const H = aspect >= 1 ? Math.round(STROBE_TOL.out / aspect) : STROBE_TOL.out;
    const cams = new Map<JSample, THREE.PerspectiveCamera>();
    const camOf = (s: JSample) => {
      let c = cams.get(s);
      if (!c && s.cam) {
        c = new THREE.PerspectiveCamera(s.cam.fov, aspect, 0.05, 400);
        c.position.copy(s.cam.p);
        c.quaternion.copy(s.cam.q);
        c.updateMatrixWorld(true);
        cams.set(s, c);
      }
      return c;
    };
    /** px on the output frame, or null off it / behind the lens */
    const px = (c: THREE.PerspectiveCamera, p: THREE.Vector3) => {
      const v = p.clone().project(c);
      if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
      return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H] as [number, number];
    };
    const P3 = (v: THREE.Vector3): [number, number, number] => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
    // (the samples of one frame, in sub-frame order)
    const frames = new Map<number, JSample[]>();
    for (const s of S) frames.set(s.frameT, [...(frames.get(s.frameT) ?? []), s]);
    for (const [frameT, ss] of frames) {
      ss.sort((a, b) => a.k - b.k);
      if (ss.length < 2) continue;
      /** owner → the worst part: its px per step */
      const worst = new Map<string, { part: string; steps: number[]; max: number; p: THREE.Vector3 }>();
      // each part's steps; then the worst part per owner
      const partMax = new Map<string, { owner: string; part: string; steps: number[]; max: number; p: THREE.Vector3 }>();
      for (let k = 0; k + 1 < ss.length; k++) {
        const A = ss[k];
        const B = ss[k + 1];
        const ca = camOf(A);
        const cb = camOf(B);
        if (!ca || !cb) continue;
        for (const [key, a] of A.st) {
          const b = B.st.get(key);
          if (!b) continue;
          // (a point on the face counts where the face is turned to the lens; on the head's outline, edge-on to it too)
          if (a.n && a.n.dot(ca.position.clone().sub(a.p).normalize()) <= -(a.g ?? 0)) continue;
          const pa = px(ca, a.p);
          const pb = px(cb, b.p);
          if (!pa || !pb) continue;
          const d = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
          let e = partMax.get(key);
          if (!e) partMax.set(key, (e = { owner: a.owner, part: a.part, steps: new Array(ss.length - 1).fill(0), max: 0, p: a.p }));
          e.steps[k] = d;
          if (d > e.max) {
            e.max = d;
            e.p = a.p;
          }
        }
        // the camera: a grid over the image carried from A's view into B's, at the set behind each grid point (the room's
        // walls, floor and ceiling, the furniture; outside, the exterior's street and buildings), or at the focus distance
        // where nothing is known to stand (the people and props are followed themselves)
        let cm = 0;
        const fwd = V(0, 0, -1).applyQuaternion(ca.quaternion);
        for (let gx = 0; gx < 5; gx++)
          for (let gy = 0; gy < 5; gy++) {
            const ndc = V(-1 + gx * 0.5, -1 + gy * 0.5, 0.5);
            const dir = ndc.clone().unproject(ca).sub(ca.position).normalize();
            const set = setDepth(ca.position, dir);
            for (const along of [isFinite(set) ? set : Math.max(0.3, A.cam!.focus) / Math.max(0.2, dir.dot(fwd))]) {
              const p = ca.position.clone().addScaledVector(dir, along);
              const pa = [((ndc.x + 1) / 2) * W, ((1 - ndc.y) / 2) * H];
              const v = p.project(cb);
              const pb = [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
              cm = Math.max(cm, Math.hypot(pb[0] - pa[0], pb[1] - pa[1]));
            }
          }
        const key = 'camera|whole image';
        let e = partMax.get(key);
        if (!e) partMax.set(key, (e = { owner: 'camera', part: 'whole image', steps: new Array(ss.length - 1).fill(0), max: 0, p: ca.position.clone() }));
        e.steps[k] = cm;
        e.max = Math.max(e.max, cm);
      }
      for (const e of partMax.values()) {
        if (e.max <= STROBE_TOL.px) continue;
        const w = worst.get(e.owner);
        if (!w || e.max > w.max) worst.set(e.owner, { part: e.part, steps: e.steps, max: e.max, p: e.p });
      }
      for (const [owner, w] of worst) {
        const label = owner === 'camera' ? 'camera' : host.pr.props[owner] ? `${owner} (held)` : owner;
        const cam = ss[0].cam;
        // a step or two among still ones is a snap (a pop inside the frame: more sub-frames can't smooth it), not a strobe:
        // the steps over a third of the largest are at most one in eight of them (one, with up to 11 sub-frames)
        const big = w.steps.filter((d) => d > Math.max(1, w.max / 3)).length;
        const snap = w.steps.length >= 2 && big <= Math.max(1, Math.round(w.steps.length / 8));
        out.push({
          t: +frameT.toFixed(3),
          kind: snap ? 'snap' : 'strobe',
          a: `${label}${owner === 'camera' ? '' : `.${w.part}`}`,
          b: `${tag ? `${tag}` : ''}`,
          depth: +w.max.toFixed(1),
          p: P3(w.p),
          view: cam ? P3(cam.p.clone().sub(w.p).normalize()) : undefined,
          note: `${w.part}: ${w.steps.map((d) => d.toFixed(1)).join(' / ')} px between its ${ss.length} sub-frames (${W}x${H}), up to ${w.max.toFixed(1)} px: ${snap ? 'one step, a snap inside the frame' : `${ss.length} copies${owner === 'camera' ? ' of the whole image' : ''}`}`,
        });
      }
    }
    return out;
  }
  /** every tracked point of the cast, the props, the chairs and the leaves, posed now */
  function snapshot(sub: SubFrame): JSample {
    const group = host.root.parent ?? host.root;
    cast ??= findCast(group);
    const f = host.qaFrame;
    const pts: JSample['pts'] = new Map();
    // (a prop's points keep one key whether it rests or is held, so the step where a hand takes it up or lets it go, the
    // moment it snaps to or from the hand, is compared too; the label says which it was)
    const put = (owner: string, part: string, cls: string, p: THREE.Vector3, label = owner) => pts.set(`${owner}|${part}`, { p, cls, owner, part, label });
    for (const c of cast) {
      if (!shown(c.root)) continue;
      c.root.updateMatrixWorld(true);
      const who = c.actor;
      const F = FACE[c.id].cranium;
      const hm = c.head.matrixWorld;
      put(who, 'head', 'head', V(...F.c).applyMatrix4(hm));
      put(who, 'face', 'head', V(F.c[0], F.c[1], F.c[2] + F.r[2]).applyMatrix4(hm));
      put(who, 'neck', 'torso', pWorld(c.bones.neck));
      put(who, 'chest', 'torso', pWorld(c.bones.chest));
      put(who, 'pelvis', 'torso', pWorld(c.bones.hips));
      put(who, 'pelvis front', 'torso', V(0, 0, 0.12).applyMatrix4(c.bones.hips.matrixWorld));
      for (const s of ['L', 'R'] as const) {
        put(who, `elbow${s}`, 'elbow', pWorld(c.bones[`fore${s}`]));
        put(who, `wrist${s}`, 'hand', pWorld(c.bones[`hand${s}`]));
        const h = c.hands[s];
        if (h) put(who, `fingers${s}`, 'hand', V(0, 0, PALM.len).applyMatrix4(h.frame.matrixWorld));
        put(who, `knee${s}`, 'knee', pWorld(c.bones[`shin${s}`]));
        put(who, `ankle${s}`, 'foot', pWorld(c.bones[`foot${s}`]));
        const ft = c.feet[s];
        if (ft) put(who, `toe${s}`, 'foot', V((ft.shoe.min.x + ft.shoe.max.x) / 2, ft.sole.min.y, ft.shoe.max.z).applyMatrix4(ft.g.matrixWorld));
      }
    }
    const state = f?.state;
    for (const [name, rig] of Object.entries(host.pr.props)) {
      if (!shown(rig.obj)) continue;
      rig.obj.updateWorldMatrix(true, false);
      const held = !!host.qaHeld?.get(name);
      const by = held && state ? Object.values(state.actors).find((a) => a.hold.L === name || a.hold.R === name)?.id : undefined;
      const label = held ? `${name} (held${by ? ` by ${by}` : ''})` : `${name} (resting)`;
      put(name, 'base', 'prop', V().setFromMatrixPosition(rig.obj.matrixWorld), label);
      // (a point off its axis: a flip or a spin shows too)
      put(name, 'corner', 'prop', V(0.06, 0.06, 0.06).applyMatrix4(rig.obj.matrixWorld), label);
    }
    for (const [id, g] of Object.entries(host.furniture.chairs)) {
      g.updateWorldMatrix(true, false);
      put(id, 'seat', 'prop', V(0, SEAT_Y, 0.15).applyMatrix4(g.matrixWorld));
    }
    for (const o of OPENING_NAMES) {
      const obj = OPENING_OBJ(host)[o];
      obj.updateWorldMatrix(true, false);
      const [a, b] = OPENINGS[o].leaf;
      put(o, 'leaf edge', 'prop', V(Math.abs(a[0]) > Math.abs(b[0]) ? a[0] : b[0], (a[1] + b[1]) / 2, Math.abs(a[2]) > Math.abs(b[2]) ? a[2] : b[2]).applyMatrix4(obj.matrixWorld));
    }
    const camera = cin.camera as THREE.PerspectiveCamera;
    const cam = api.cam ? null : { p: camera.position.clone(), q: camera.quaternion.clone(), fov: cin.lens.fov, focus: cin.lens.focus };
    const sh = (f as StageFrame | undefined)?.shot;
    const walking = new Set<string>();
    const sceneId = (f as StageFrame | undefined)?.scene?.id;
    for (const [id, a] of Object.entries(state?.actors ?? {}))
      if (a.walkT > 0 && a.walkT < 1 && a.u < 1 && !FACE_AWAY_OK.some((w) => w.scene === sceneId && w.actor === id && w.to === a.to && sub.t >= (w.t0 ?? -Infinity) && sub.t <= (w.t1 ?? Infinity))) walking.add(id);
    return { t: sub.t, frameT: sub.frameT, k: sub.k, shot: sh ? `${sh.kind}|${sh.t0.toFixed(3)}|${sh.subject ?? ''}` : '', pts, cam, walking, st: strobePoints() };
  }

  /** the steps between neighbouring sub-frames that no real motion makes (one record per owner and step) */
  function analyseJumps(S: JSample[], tag: string): QARecord[] {
    const out: QARecord[] = [];
    const P3 = (v: THREE.Vector3): [number, number, number] => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
    const cut = (i: number) => S[i].frameT !== S[i + 1].frameT && S[i].shot !== S[i + 1].shot;
    const where = (i: number) => (S[i].frameT === S[i + 1].frameT ? 'inside a frame' : cut(i) ? 'across a cut' : 'between frames');
    /** is p in the frame of sample j's camera (the cinema camera's aspect) */
    const aspect = (cin.camera as THREE.PerspectiveCamera).aspect;
    const onScreen = (j: number, p: THREE.Vector3) => {
      const c = S[j].cam;
      if (!c) return true;
      const v = p.clone().sub(c.p).applyQuaternion(c.q.clone().invert());
      if (v.z > -0.05) return false;
      const tv = Math.tan((c.fov * Math.PI) / 360);
      return Math.abs(v.y / -v.z) <= tv * 1.05 && Math.abs(v.x / -v.z) <= tv * aspect * 1.05;
    };
    const when = (i: number) => (S[i].frameT === S[i + 1].frameT ? `sub-frames ${S[i].k}→${S[i + 1].k} of the frame at ${S[i].frameT.toFixed(3)} s` : `the frame at ${S[i].frameT.toFixed(3)} s to the next`);
    const sfx = tag ? ` (${tag})` : '';
    // a point's step i (sample i → i+1), its velocity, and what its neighbours' velocity carries over the same time
    const stepOf = (key: string, i: number) => {
      const a = S[i]?.pts.get(key), b = S[i + 1]?.pts.get(key);
      if (!a || !b) return null;
      const dt = S[i + 1].t - S[i].t;
      if (dt <= 0) return null;
      return { d: b.p.clone().sub(a.p), dt };
    };
    for (let i = 0; i + 1 < S.length; i++) {
      const worst = new Map<string, { kind: string; owner: string; label: string; jump: number; part: string; d: number; dt: number; ref: number; p: THREE.Vector3; n: number; parts: string[]; seen: boolean }>();
      for (const [key, b] of S[i + 1].pts) {
        const st = stepOf(key, i);
        if (!st) continue;
        const d = st.d.length();
        if (d < JUMP_TOL.min) continue;
        const nb = [stepOf(key, i - 1), stepOf(key, i + 1)].filter((x): x is { d: THREE.Vector3; dt: number } => !!x);
        const vref = nb.length ? nb.reduce((acc, x) => acc.addScaledVector(x.d, 1 / x.dt), V()).multiplyScalar(1 / nb.length) : null;
        const excess = vref ? st.d.clone().addScaledVector(vref, -st.dt).length() : 0;
        const lim = JUMP_TOL.speed[b.cls] ?? 4;
        const fast = d / st.dt > lim;
        // (a fast point on a curved path strays from its neighbours' straight line over a long step: the allowance
        // grows with how far that velocity carries it)
        const step = vref !== null && excess > (JUMP_TOL.excess[b.cls] ?? 0.02) + JUMP_TOL.curve * vref.length() * st.dt;
        if (!fast && !step) continue;
        // a step no motion explains (beyond the neighbours' velocity) is a jump; a point as fast as its neighbours but
        // past the speed limit is smooth: overspeed (a smear, not a double)
        const kind = step || !vref ? 'jump' : 'overspeed';
        const jump = step ? excess : d - lim * st.dt;
        const seen = onScreen(i + 1, b.p);
        const wk = `${kind}|${b.owner}`;
        const w = worst.get(wk);
        // (a prop taken up or let go in this step: both states in the label)
        const was = S[i].pts.get(key)?.label ?? b.label;
        const label = was === b.label ? b.label : `${b.owner} (${was.replace(/^.*\((.*)\)$/, '$1')} → ${b.label.replace(/^.*\((.*)\)$/, '$1')})`;
        if (!w) worst.set(wk, { kind, owner: b.owner, label, jump, part: b.part, d, dt: st.dt, ref: vref?.length() ?? 0, p: b.p, n: 1, parts: [b.part], seen });
        else {
          w.n++;
          w.parts.push(b.part);
          w.seen ||= seen;
          if (jump > w.jump) Object.assign(w, { jump, part: b.part, d, dt: st.dt, ref: vref?.length() ?? 0, p: b.p });
        }
      }
      // (a head turning too fast: the face point round the head's centre, head-whip; never across a cut)
      if (!cut(i))
        for (const [key, b] of S[i + 1].pts) {
          if (b.part !== 'face') continue;
          const hk = `${b.owner}|head`;
          const f0 = S[i].pts.get(key), h0 = S[i].pts.get(hk), h1 = S[i + 1].pts.get(hk);
          const dt = S[i + 1].t - S[i].t;
          if (!f0 || !h0 || !h1 || dt <= 0) continue;
          const r0 = f0.p.clone().sub(h0.p), r1 = b.p.clone().sub(h1.p);
          const w = r0.angleTo(r1) / dt;
          if (w <= JUMP_TOL.headTurn) continue;
          const seen = onScreen(i + 1, b.p);
          out.push({
            t: +S[i + 1].frameT.toFixed(4),
            kind: 'head-whip',
            a: b.owner,
            b: where(i) + (tag || !seen ? ` (${[tag, seen ? '' : 'off screen'].filter(Boolean).join(', ')})` : ''),
            depth: +w.toFixed(2),
            p: P3(b.p),
            note: `the head turned ${((r0.angleTo(r1) * 180) / Math.PI).toFixed(1)}° in ${(dt * 1000).toFixed(1)} ms (${w.toFixed(1)} rad/s), ${when(i)}`,
          });
        }
      // (a pose that changes on a cut is a jump cut, not a double: its own kind, cut-jump; the eye-line cheat re-aims the faces there)
      for (const w of worst.values())
        out.push({
          // (the output frame it shows in: render it with frames.ts --at t)
          t: +S[i + 1].frameT.toFixed(4),
          kind: cut(i) ? 'cut-jump' : w.kind,
          a: w.label,
          b: where(i) + (tag || !w.seen ? ` (${[tag, w.seen ? '' : 'off screen'].filter(Boolean).join(', ')})` : ''),
          depth: +w.jump.toFixed(4),
          p: P3(w.p),
          note: `${w.part} ${(w.d * 100).toFixed(1)} cm in ${(w.dt * 1000).toFixed(1)} ms (${(w.d / w.dt).toFixed(1)} m/s; its neighbours ${w.ref.toFixed(1)} m/s), ${when(i)}; ${w.n} part${w.n > 1 ? 's' : ''}: ${w.parts.slice(0, 8).join(' ')}`,
        });
    }
    // face-away: a walking actor in the frame with the face turned from the lens past side-on, once per frame (the
    // released film's own run of it is the reference: a walk away from the lens is often the blocking)
    for (let i = 0; i < S.length; i++) {
      const sm = S[i], c = sm.cam;
      if (!c || sm.k !== 0) continue;
      for (const who of sm.walking) {
        const head = sm.pts.get(`${who}|head`)?.p, face = sm.pts.get(`${who}|face`)?.p;
        if (!head || !face || !onScreen(i, head)) continue;
        const fwd = face.clone().sub(head).normalize();
        const toCam = c.p.clone().sub(head).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, fwd.dot(toCam))));
        if (ang > Math.PI / 2)
          out.push({ t: +sm.frameT.toFixed(4), kind: 'face-away', a: who, b: `walking${sfx}`, depth: +(ang - Math.PI / 2).toFixed(4), p: P3(head), note: `${who}'s face ${((ang * 180) / Math.PI).toFixed(0)}° from the lens, walking` });
      }
    }
    // the camera: inside a frame any step past a pan's speed; between frames the same, unless the shot changed (a cut)
    const camStep = (i: number) => {
      const a = S[i]?.cam, b = S[i + 1]?.cam;
      if (!a || !b) return null;
      if (S[i].frameT !== S[i + 1].frameT && S[i].shot !== S[i + 1].shot) return null;
      const dt = S[i + 1].t - S[i].t;
      if (dt <= 0) return null;
      const turn = 2 * Math.acos(Math.min(1, Math.abs(a.q.dot(b.q))));
      const move = a.p.distanceTo(b.p) / Math.max(0.5, Math.min(a.focus, b.focus));
      const zoom = (Math.abs(a.fov - b.fov) * Math.PI) / 360;
      return { ang: turn + move + zoom, turn, move, zoom, dt };
    };
    for (let i = 0; i + 1 < S.length; i++) {
      const st = camStep(i);
      if (!st || st.ang < JUMP_TOL.camMin) continue;
      const nb = [camStep(i - 1), camStep(i + 1)].filter((x): x is NonNullable<typeof x> => !!x);
      const ref = nb.length ? nb.reduce((s, x) => s + x.ang / x.dt, 0) / nb.length : null;
      const excess = ref !== null ? st.ang - ref * st.dt : 0;
      const fast = st.ang / st.dt > JUMP_TOL.camSpeed;
      const step = ref !== null && excess > JUMP_TOL.camExcess + JUMP_TOL.curve * ref * st.dt;
      if (!fast && !step) continue;
      const kind = step || ref === null ? 'cam-jump' : 'cam-overspeed';
      const jump = step ? excess : st.ang - JUMP_TOL.camSpeed * st.dt;
      const deg = (r: number) => ((r * 180) / Math.PI).toFixed(2);
      const c = S[i + 1].cam!;
      const fwd = V(0, 0, -1).applyQuaternion(c.q).multiplyScalar(Math.min(3, c.focus)).add(c.p);
      out.push({
        t: +S[i + 1].frameT.toFixed(4),
        kind,
        a: 'camera',
        b: where(i) + sfx,
        depth: +jump.toFixed(5),
        p: P3(fwd),
        note: `${deg(st.ang)}° apparent in ${(st.dt * 1000).toFixed(1)} ms (turn ${deg(st.turn)}°, move ${deg(st.move)}°, zoom ${deg(st.zoom)}°; ${deg(st.ang / st.dt)}°/s, its neighbours ${ref === null ? '-' : deg(ref)}°/s), ${when(i)}, shot ${S[i + 1].shot}`,
      });
    }
    return out;
  }

  async function jumps(t0: number, t1: number, tag = '') {
    const fps = cin.fps;
    const S: JSample[] = [];
    const wasFast = api.fast;
    api.fast = true;
    subHook = (sub) => S.push(snapshot(sub));
    try {
      for (let i = Math.ceil(t0 * fps - 1e-6); i / fps <= t1 + 1e-6; i++) await window.__render(i / fps);
    } finally {
      subHook = null;
      api.fast = wasFast;
    }
    return [...analyseJumps(S, tag), ...analyseStrobe(S, tag)];
  }

  // ── skin through clothing (SKIN_TOL): one ID pass of the shot, a code and the view depth in each pixel ──
  const PIECES = [...SKIN_PIECES, ...GARMENT_PIECES, ...INNER_PIECES];
  /** a pixel's code: 0 nothing, 1 not a figure, else (actor + 1)·1000 + class·100 + piece + 1 (class 1 skin, 2 clothes, 3 the rest) */
  const idCode = (actor: number, piece: string) => {
    const i = PIECES.indexOf(piece);
    const cls = SKIN_PIECES.includes(piece) ? 1 : GARMENT_PIECES.includes(piece) ? 2 : 3;
    return (actor + 1) * 1000 + cls * 100 + (i + 1);
  };
  const idMats = new Map<string, THREE.MeshBasicMaterial>();
  /** a flat material writing (code, view depth) to a float target (a MeshBasicMaterial, so skinning and instancing come with it) */
  const idMat = (code: number, side: THREE.Side) => {
    const k = `${code}|${side}`;
    let m = idMats.get(k);
    if (!m) {
      const u = { value: code };
      m = new THREE.MeshBasicMaterial({ side, fog: false, toneMapped: false });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uQaId = u;
        // (a garment's own parts, toy-cloth's per-vertex `part`: 0 its body, 1 its sleeve tubes; 0 where a mesh has none)
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vQaZ;\nattribute float part;\nvarying float vQaPart;\nattribute float lip;\nvarying float vQaLip;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvQaZ = -mvPosition.z;\nvQaPart = part;\nvQaLip = lip;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vQaZ;\nvarying float vQaPart;\nvarying float vQaLip;\nuniform float uQaId;')
          // (alpha: 1 + part + 10 × (lip + 2); 'lip' is pixar-face's per-vertex code on the 'face' mesh: 1 the upper lip,
          // -1 the lower, ±2 the mouth pocket's walls, 0 elsewhere and on every mesh without it)
          .replace(/}\s*$/, 'gl_FragColor = vec4(uQaId, vQaZ, gl_FrontFacing ? 1.0 : 0.0, 1.0 + floor(vQaPart + 0.5) + 10.0 * (floor(vQaLip + 0.5) + 2.0));\n}');
      };
      idMats.set(k, m);
    }
    return m;
  };
  let idRT: THREE.WebGLRenderTarget | null = null;
  let idBuf: Float32Array | null = null;
  /** a troika Text (the words): it has no type flag; its layout fields and sync() mark it */
  const isText = (o: THREE.Object3D) => typeof (o as unknown as { sync?: unknown }).sync === 'function' && 'anchorX' in o && 'text' in o;
  /** see-through, glowing or invisible: left out of the ID pass (a lens, a window's glass, a light's beam) */
  const seeThrough = (m: THREE.Material) =>
    !m.visible || !m.colorWrite || (m.transparent && (m.opacity < 0.98 || !m.depthWrite)) || ((m as THREE.MeshPhysicalMaterial).transmission ?? 0) > 0 || m.blending === THREE.AdditiveBlending;

  /** the ID pass at the pose now, from the shot's camera (pinhole); codes and view depths, rows bottom-up */
  /** the ID pass's render targets by size (the shot's, and the face pass's small frontal views) */
  const idRTs = new Map<string, { rt: THREE.WebGLRenderTarget; buf: Float32Array }>();
  /** view: another camera and size instead of the shot's (the lip pass's frontal view), and `only` the meshes it keeps */
  function idPass(
    on: CharRef[],
    noSkin = false,
    hide?: Set<string>,
    view?: { cam: THREE.Camera; w: number; h: number; only?: (piece: string, who: number | undefined) => boolean },
  ): { code: Int32Array; z: Float32Array; front: Uint8Array; part: Uint8Array; lip: Int8Array; w: number; h: number; cam: THREE.PerspectiveCamera } {
    const r = cin.renderer;
    const scene = cin.scene;
    const base = cin.camera as THREE.PerspectiveCamera;
    base.updateMatrixWorld(true);
    const aspect = base.aspect;
    const w = view ? view.w : aspect >= 1 ? SKIN_TOL.px : Math.round(SKIN_TOL.px * aspect);
    const h = view ? view.h : aspect >= 1 ? Math.round(SKIN_TOL.px / aspect) : SKIN_TOL.px;
    {
      const key = `${w}x${h}`;
      let e = idRTs.get(key);
      if (!e) {
        e = { rt: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), buf: new Float32Array(w * h * 4) };
        idRTs.set(key, e);
      }
      idRT = e.rt;
      idBuf = e.buf;
    }
    let cam = new THREE.PerspectiveCamera(cin.lens.fov, aspect, base.near, base.far);
    if (view) cam = view.cam as THREE.PerspectiveCamera;
    else {
      cam.matrixAutoUpdate = false;
      cam.matrix.copy(base.matrixWorld);
      cam.updateMatrixWorld(true);
    }
    // which figure each mesh belongs to
    const owner = new Map<THREE.Object3D, number>();
    on.forEach((c, i) => c.root.traverse((o) => owner.set(o, i)));
    const saved: { o: THREE.Object3D; m?: THREE.Material | THREE.Material[]; vis: boolean }[] = [];
    scene.traverse((o) => {
      const any = o as THREE.Mesh;
      // (and the words: a troika Text's material is a derived one, or a pair with its outline, that can't be swapped and put back)
      if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || isText(o)) {
        saved.push({ o, vis: o.visible });
        o.visible = false;
        return;
      }
      if (!any.isMesh) return;
      const mats = Array.isArray(any.material) ? any.material : [any.material];
      saved.push({ o, m: any.material, vis: o.visible });
      if (mats.every(seeThrough)) {
        o.visible = false;
        return;
      }
      const side = mats.find((m) => !seeThrough(m))!.side;
      const who = owner.get(o);
      const piece = irisA(o) !== undefined ? 'ball' : o.name;
      if ((view?.only && !view.only(piece, who)) || (who !== undefined && ((noSkin && SKIN_PIECES.includes(piece)) || hide?.has(piece)))) {
        o.visible = false;
        return;
      }
      any.material = idMat(who === undefined ? 1 : idCode(who, piece), side);
    });
    const prevRT = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    const sh = { auto: r.shadowMap.autoUpdate, needs: r.shadowMap.needsUpdate };
    const sc = { bg: scene.background, fog: scene.fog, ov: scene.overrideMaterial };
    try {
      r.shadowMap.autoUpdate = false;
      r.shadowMap.needsUpdate = false;
      scene.background = null;
      scene.fog = null;
      scene.overrideMaterial = null;
      r.autoClear = true;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(idRT);
      r.clear();
      r.render(scene, cam);
      r.readRenderTargetPixels(idRT!, 0, 0, w, h, idBuf!);
    } finally {
      r.setRenderTarget(prevRT);
      r.setClearColor(prevClear, prevAlpha);
      r.autoClear = prevAuto;
      r.shadowMap.autoUpdate = sh.auto;
      r.shadowMap.needsUpdate = sh.needs;
      scene.background = sc.bg;
      scene.fog = sc.fog;
      scene.overrideMaterial = sc.ov;
      for (const x of saved) {
        if (x.m) (x.o as THREE.Mesh).material = x.m;
        x.o.visible = x.vis;
      }
    }
    const code = new Int32Array(w * h);
    const z = new Float32Array(w * h);
    const front = new Uint8Array(w * h);
    const part = new Uint8Array(w * h);
    const lip = new Int8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      code[i] = Math.round(idBuf![i * 4]);
      z[i] = idBuf![i * 4 + 1] > 0 ? idBuf![i * 4 + 1] : Infinity;
      front[i] = idBuf![i * 4 + 2] > 0.5 ? 1 : 0;
      const pl = Math.max(0, Math.round(idBuf![i * 4 + 3] - 1));
      part[i] = pl % 10;
      lip[i] = code[i] ? Math.floor(pl / 10) - 2 : 0;
    }
    return { code, z, front, part, lip, w, h, cam };
  }

  // ── the parity test (SKIN_TOL.parity): the winding pass ──
  /** the channel each garment piece counts in */
  const WIND_CH: Record<string, number> = { top: 0, outer: 1, legs: 2, trim: 3 };
  const windZ = { value: null as THREE.Texture | null };
  const windMats = new Map<number, THREE.MeshBasicMaterial>();
  /** a garment piece's surfaces behind the ID pass's depth in each pixel, counted in its channel: a back face +1 (the ray
   *  leaving its solid), a front face -1 (entering it); every surface, both sides, nothing hiding another */
  const windMat = (ch: number) => {
    let m = windMats.get(ch);
    if (!m) {
      const mask = new THREE.Vector4(ch === 0 ? 1 : 0, ch === 1 ? 1 : 0, ch === 2 ? 1 : 0, ch === 3 ? 1 : 0);
      m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false, depthTest: false, depthWrite: false });
      m.blending = THREE.CustomBlending;
      m.blendEquation = m.blendEquationAlpha = THREE.AddEquation;
      m.blendSrc = m.blendDst = m.blendSrcAlpha = m.blendDstAlpha = THREE.OneFactor;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uQaZ = windZ;
        sh.uniforms.uQaMask = { value: mask };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vQaZ;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvQaZ = -mvPosition.z;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vQaZ;\nuniform sampler2D uQaZ;\nuniform vec4 uQaMask;')
          .replace(/}\s*$/, 'float zP = texelFetch(uQaZ, ivec2(gl_FragCoord.xy), 0).g;\nif (zP <= 0.0 || vQaZ <= zP + 0.0005) discard;\ngl_FragColor = uQaMask * (gl_FrontFacing ? -1.0 : 1.0);\n}');
      };
      windMats.set(ch, m);
    }
    return m;
  };
  let windRT: THREE.WebGLRenderTarget | null = null;
  let windBuf: Float32Array | Uint16Array | null = null;
  /** the winding pass, right after idPass (it reads that pass's depth): per pixel and garment channel (WIND_CH), how many
   *  of that piece's solids the point the ID pass sees is inside (each piece's mesh is closed and faces out: a point
   *  outside a solid crosses into it and out again behind, 0; inside it only out, 1; an inside-out fold, -1) */
  function windPass(on: CharRef[], w: number, h: number, cam: THREE.PerspectiveCamera): Float32Array {
    const r = cin.renderer;
    const scene = cin.scene;
    // (adding float32 colours needs EXT_float_blend; else half floats, exact for small counts)
    const f32 = r.extensions.has('EXT_float_blend');
    if (!windRT || windRT.width !== w || windRT.height !== h) {
      windRT?.dispose();
      windRT = new THREE.WebGLRenderTarget(w, h, { type: f32 ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      windBuf = f32 ? new Float32Array(w * h * 4) : new Uint16Array(w * h * 4);
    }
    windZ.value = idRT!.texture;
    const owner = new Map<THREE.Object3D, number>();
    on.forEach((c, i) => c.root.traverse((o) => owner.set(o, i)));
    const saved: { o: THREE.Object3D; m?: THREE.Material | THREE.Material[]; vis: boolean }[] = [];
    scene.traverse((o) => {
      const any = o as THREE.Mesh;
      if (!any.isMesh || owner.get(o) === undefined || !(o.name in WIND_CH) || (Array.isArray(any.material) ? any.material : [any.material]).every(seeThrough)) {
        if (any.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || isText(o)) {
          saved.push({ o, vis: o.visible });
          o.visible = false;
        }
        return;
      }
      saved.push({ o, m: any.material, vis: o.visible });
      any.material = windMat(WIND_CH[o.name]);
    });
    const prevRT = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    const sh = { auto: r.shadowMap.autoUpdate, needs: r.shadowMap.needsUpdate };
    const sc = { bg: scene.background, fog: scene.fog, ov: scene.overrideMaterial };
    try {
      r.shadowMap.autoUpdate = false;
      r.shadowMap.needsUpdate = false;
      scene.background = null;
      scene.fog = null;
      scene.overrideMaterial = null;
      r.autoClear = true;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(windRT);
      r.clear();
      r.render(scene, cam);
      r.readRenderTargetPixels(windRT!, 0, 0, w, h, windBuf!);
    } finally {
      r.setRenderTarget(prevRT);
      r.setClearColor(prevClear, prevAlpha);
      r.autoClear = prevAuto;
      r.shadowMap.autoUpdate = sh.auto;
      r.shadowMap.needsUpdate = sh.needs;
      scene.background = sc.bg;
      scene.fog = sc.fog;
      scene.overrideMaterial = sc.ov;
      for (const x of saved) {
        if (x.m) (x.o as THREE.Mesh).material = x.m;
        x.o.visible = x.vis;
      }
      windZ.value = null;
    }
    const out = new Float32Array(w * h * 4);
    if (f32) out.set(windBuf as Float32Array);
    else for (let i = 0; i < w * h * 4; i++) out[i] = THREE.DataUtils.fromHalfFloat((windBuf as Uint16Array)[i]);
    return out;
  }

  // ── iris-hidden (SKIN_TOL.iris*): the eye pass ──
  /** an eyeball: a mesh with the painted-eye material (materials.ts eyeMaterial: the iris a cap round its object +z of
   *  angular radius uIrisA) */
  const irisA = (o: THREE.Object3D) => ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.uIrisA?.value as number | undefined;
  const eyeMats = new Map<number, THREE.ShaderMaterial>();
  /** an eyeball's code in R (EYE0 + its index) and in G whether the pixel is its iris (or pupil) */
  const EYE0 = 10;
  const eyeMat = (i: number, a: number) => {
    const k = i * 1000 + Math.round(a * 1000);
    let m = eyeMats.get(k);
    if (!m) {
      m = new THREE.ShaderMaterial({
        uniforms: { uCode: { value: EYE0 + i }, uIrisA: { value: a } },
        vertexShader: 'varying vec3 vObj;\nvoid main() { vObj = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform float uCode; uniform float uIrisA; varying vec3 vObj;\nvoid main() { vec3 n = normalize(vObj); gl_FragColor = vec4(uCode, acos(clamp(n.z, -1.0, 1.0)) < uIrisA ? 1.0 : 0.0, 0.0, 1.0); }',
      });
      eyeMats.set(k, m);
    }
    return m;
  };
  interface EyeRef {
    actor: string;
    side: 'L' | 'R';
    ball: THREE.Mesh;
    a: number;
  }
  /** every shown figure's eyeballs, the left (its group's scale +1) first */
  const eyesOf = (on: CharRef[]): EyeRef[] => {
    const out: EyeRef[] = [];
    for (const c of on)
      c.root.traverse((o) => {
        const a = irisA(o);
        if (a !== undefined && (o as THREE.Mesh).isMesh) out.push({ actor: c.actor, side: (o.parent?.scale.x ?? 1) > 0 ? 'L' : 'R', ball: o as THREE.Mesh, a });
      });
    return out;
  };
  /** the eye pass at the pose now, from the shot's camera: per eye, its iris and white px in view (everything else in
   *  front of it), and its iris px with only the eyeballs drawn (the ball's own far side still hides itself) */
  function eyePass(on: CharRef[]): { eye: EyeRef; I: number; W: number; I0: number; px: number; cx: number; cy: number }[] {
    const r = cin.renderer;
    const scene = cin.scene;
    const eyes = eyesOf(on);
    if (!eyes.length) return [];
    const base = cin.camera as THREE.PerspectiveCamera;
    base.updateMatrixWorld(true);
    const aspect = base.aspect;
    const w = aspect >= 1 ? SKIN_TOL.px : Math.round(SKIN_TOL.px * aspect);
    const h = aspect >= 1 ? Math.round(SKIN_TOL.px / aspect) : SKIN_TOL.px;
    {
      // (the ID pass's render targets, by size)
      const key = `${w}x${h}`;
      let e = idRTs.get(key);
      if (!e) {
        e = { rt: new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), buf: new Float32Array(w * h * 4) };
        idRTs.set(key, e);
      }
      idRT = e.rt;
      idBuf = e.buf;
    }
    const cam = new THREE.PerspectiveCamera(cin.lens.fov, aspect, base.near, base.far);
    cam.matrixAutoUpdate = false;
    cam.matrix.copy(base.matrixWorld);
    cam.updateMatrixWorld(true);
    const index = new Map<THREE.Object3D, number>();
    eyes.forEach((e, i) => index.set(e.ball, i));
    const counts = eyes.map(() => ({ I: 0, W: 0, I0: 0, sx: 0, sy: 0 }));
    const draw = (onlyEyes: boolean) => {
      const saved: { o: THREE.Object3D; m?: THREE.Material | THREE.Material[]; vis: boolean }[] = [];
      scene.traverse((o) => {
        const any = o as THREE.Mesh;
        if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || isText(o)) {
          saved.push({ o, vis: o.visible });
          o.visible = false;
          return;
        }
        if (!any.isMesh) return;
        const i = index.get(o);
        saved.push({ o, m: any.material, vis: o.visible });
        if (i !== undefined) {
          any.material = eyeMat(i, eyes[i].a);
          return;
        }
        const mats = Array.isArray(any.material) ? any.material : [any.material];
        if (onlyEyes || mats.every(seeThrough)) {
          o.visible = false;
          return;
        }
        any.material = idMat(1, mats.find((m) => !seeThrough(m))!.side);
      });
      const prevRT = r.getRenderTarget();
      const prevClear = r.getClearColor(new THREE.Color());
      const prevAlpha = r.getClearAlpha();
      const prevAuto = r.autoClear;
      const sh = { auto: r.shadowMap.autoUpdate, needs: r.shadowMap.needsUpdate };
      const sc = { bg: scene.background, fog: scene.fog, ov: scene.overrideMaterial };
      try {
        r.shadowMap.autoUpdate = false;
        r.shadowMap.needsUpdate = false;
        scene.background = null;
        scene.fog = null;
        scene.overrideMaterial = null;
        r.autoClear = true;
        r.setClearColor(0x000000, 0);
        r.setRenderTarget(idRT);
        r.clear();
        r.render(scene, cam);
        r.readRenderTargetPixels(idRT!, 0, 0, w, h, idBuf!);
      } finally {
        r.setRenderTarget(prevRT);
        r.setClearColor(prevClear, prevAlpha);
        r.autoClear = prevAuto;
        r.shadowMap.autoUpdate = sh.auto;
        r.shadowMap.needsUpdate = sh.needs;
        scene.background = sc.bg;
        scene.fog = sc.fog;
        scene.overrideMaterial = sc.ov;
        for (const x of saved) {
          if (x.m) (x.o as THREE.Mesh).material = x.m;
          x.o.visible = x.vis;
        }
      }
      for (let k = 0; k < w * h; k++) {
        const i = Math.round(idBuf![k * 4]) - EYE0;
        if (i < 0 || i >= eyes.length) continue;
        const iris = idBuf![k * 4 + 1] > 0.5;
        const c = counts[i];
        if (onlyEyes) {
          if (iris) c.I0++;
        } else {
          if (iris) c.I++;
          else c.W++;
          c.sx += k % w;
          c.sy += Math.floor(k / w);
        }
      }
    };
    draw(false);
    draw(true);
    const tanV = Math.tan((cam.fov * Math.PI) / 360);
    const camPos = V().setFromMatrixPosition(cam.matrixWorld);
    return eyes.map((e, i) => {
      const c = counts[i];
      e.ball.updateWorldMatrix(true, false);
      const pos = V().setFromMatrixPosition(e.ball.matrixWorld);
      const sc = V().setFromMatrixScale(e.ball.matrixWorld);
      const rad = ((e.ball.geometry as THREE.SphereGeometry).parameters?.radius ?? 0.01) * Math.abs(sc.y);
      const z = Math.max(0.05, pos.clone().sub(camPos).dot(V(0, 0, -1).transformDirection(cam.matrixWorld)));
      const rpx = (rad / (z * tanV)) * (h / 2);
      const n = c.I + c.W;
      return { eye: e, I: c.I, W: c.W, I0: c.I0, px: Math.PI * (rpx * Math.sin(e.a)) ** 2, cx: n ? c.sx / n / w : 0, cy: n ? 1 - c.sy / n / h : 0 };
    });
  }

  /** the view of a figure: the lens's angle from their chest's front (horizontal) */
  function viewOf(c: CharRef, camPos: THREE.Vector3): { ang: number; view: string } {
    const ch = pWorld(c.bones.chest);
    const fwd = V(0, 0, 0.12).applyMatrix4(c.bones.chest.matrixWorld).sub(ch);
    const to = camPos.clone().sub(ch);
    fwd.y = 0;
    to.y = 0;
    const ang = fwd.lengthSq() > 1e-8 && to.lengthSq() > 1e-8 ? fwd.angleTo(to) : 0;
    const deg = (ang * 180) / Math.PI;
    return { ang, view: deg > 135 ? 'back' : deg > 90 ? 'three-quarters behind' : deg > 45 ? 'side' : 'front' };
  }

  async function skin(t0: number, t1: number, fps: number, tag = '', what: { skin?: boolean; eyes?: boolean; face?: boolean } = { skin: true, eyes: true, face: true }) {
    const out: QARecord[] = [];
    const seen: Record<string, Record<string, number>> = {};
    const wasFast = api.fast;
    api.fast = true;
    const group = host.root.parent ?? host.root;
    let stack = new Int32Array(0);
    let patch = new Int32Array(0);
    let mark = new Uint8Array(0);
    let poke = new Uint8Array(0);
    const N4 = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    try {
      for (let i = Math.ceil(t0 * fps - 1e-6); i / fps <= t1 + 1e-6; i++) {
        const t = i / fps;
        await window.__render(t);
        group.updateMatrixWorld(true);
        cast ??= findCast(group);
        const on = cast.filter((c) => shown(c.root));
        if (!on.length) continue;
        // iris-hidden: an eye in view with its white but (nearly) none of its iris, the lids and the head taken out of it
        if (what.eyes) {
          const camE = (cin.camera as THREE.PerspectiveCamera).clone();
          camE.updateMatrixWorld(true);
          const [ew, eh] = camE.aspect >= 1 ? [SKIN_TOL.px, Math.round(SKIN_TOL.px / camE.aspect)] : [Math.round(SKIN_TOL.px * camE.aspect), SKIN_TOL.px];
          for (const r of eyePass(on)) {
            if (r.px < SKIN_TOL.irisMinPx || r.W < SKIN_TOL.irisWhite * r.px) continue;
            const share = Math.min(1, r.I / r.px);
            if (share >= SKIN_TOL.irisVisible) continue;
            const b = r.eye.ball;
            const p = V().setFromMatrixPosition(b.matrixWorld);
            const toCam = V().setFromMatrixPosition(camE.matrixWorld).sub(p).normalize();
            const sock = V(0, 0, 1).transformDirection(b.parent!.matrixWorld);
            const facing = sock.angleTo(toCam);
            if (facing > SKIN_TOL.irisFacing) continue;
            // (turned away past its socket, or covered over an iris the ball leaves in view)
            const away = V(0, 0, 1).transformDirection(b.matrixWorld).angleTo(toCam) - facing;
            const covered = r.I0 >= SKIN_TOL.irisCover * r.px && r.I < SKIN_TOL.irisVisible * r.I0;
            if (away < SKIN_TOL.irisTurn && !covered) continue;
            const deg = (x: number) => ((x * 180) / Math.PI).toFixed(0);
            out.push({
              t: +t.toFixed(3),
              kind: 'iris-hidden',
              a: `${r.eye.actor}.eye${r.eye.side}`,
              b: tag,
              depth: +(1 - share).toFixed(3),
              p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)],
              view: [+toCam.x.toFixed(3), +toCam.y.toFixed(3), +toCam.z.toFixed(3)],
              note: `iris ${(share * 100).toFixed(0)}% of a face-on disc in view (${r.I} of ${r.px.toFixed(0)} px at ${ew}x${eh}; ${r.I0} px of it left to the lens by the ball itself; its white ${r.W} px); its socket ${deg(facing)}° from the lens, the eye turned ${deg(b.rotation.y)}° across and ${deg(b.rotation.x)}° down in it, ${deg(away)}° further from the lens than its socket${covered ? ', covered' : ''}; the frame's x ${r.cx.toFixed(3)}, y ${r.cy.toFixed(3)} from the top`,
            });
          }
        }
        if (what.face) facePass(on, t, tag, out);
        if (what.skin === false) continue;
        const { code, z, part, w, h, cam } = idPass(on);
        // (how many of each garment piece's solids each pixel's point is inside: the parity test)
        const wind = windPass(on, w, h, cam);
        // (the same with every figure's skin taken out: what lies under each skin pixel)
        const under = idPass(on, true);
        const camPos = V().setFromMatrixPosition(cam.matrixWorld);
        const camFwd = V(0, 0, -1).transformDirection(cam.matrixWorld);
        if (stack.length < w * h) {
          stack = new Int32Array(w * h);
          patch = new Int32Array(w * h);
          mark = new Uint8Array(w * h);
          poke = new Uint8Array(w * h);
        }
        const tanV = Math.tan((cam.fov * Math.PI) / 360);
        on.forEach((c, ai) => {
          const lo = (ai + 1) * 1000;
          let px = 0;
          for (let k = 0; k < w * h; k++) if (code[k] >= lo + 100 && code[k] < lo + 300) px++;
          if (!px) return;
          const { ang, view } = viewOf(c, camPos);
          (seen[c.actor] ??= {})[view] = (seen[c.actor][view] ?? 0) + 1;
          const isSkin = (v: number) => v >= lo + 100 && v < lo + 200;
          const isCloth = (v: number) => v >= lo + 200 && v < lo + 300;
          // a skin pixel on the outside of its own clothes within POKE: the skin come out through them
          for (let k = 0; k < w * h; k++) poke[k] = isSkin(code[k]) && isCloth(under.code[k]) && under.front[k] && under.z[k] - z[k] < SKIN_TOL.poke ? 1 : 0;
          const report = (n: number, how: string, stats: string, skinP: Map<number, number>, clothP: Map<number, number>, zSkin: number, x0: number, x1: number, y0: number, y1: number, kind = 'skin-through') => {
            const top = (m: Map<number, number>) => (m.size ? PIECES[([...m.entries()].sort((a, b) => b[1] - a[1])[0][0] % 100) - 1] : undefined) ?? '?';
            const cx = (x0 + x1 + 1) / 2;
            const cy = (y0 + y1 + 1) / 2;
            const dir = V((cx / w) * 2 - 1, (cy / h) * 2 - 1, 0.5).unproject(cam).sub(camPos).normalize();
            const p = camPos.clone().addScaledVector(dir, zSkin / Math.max(0.05, dir.dot(camFwd)));
            const width = Math.sqrt(n) * ((2 * zSkin * tanV) / h);
            const toCam = camPos.clone().sub(p).normalize();
            out.push({
              t: +t.toFixed(3),
              kind,
              a: `${c.actor}.${top(skinP)}`,
              b: `${top(clothP)}${tag ? ` (${tag})` : ''}`,
              depth: +width.toFixed(4),
              p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)],
              view: [+toCam.x.toFixed(3), +toCam.y.toFixed(3), +toCam.z.toFixed(3)],
              note: `${how}; ${view} view (${((ang * 180) / Math.PI).toFixed(0)}° from the chest's front): ${n} px at ${w}x${h}, ${stats}; the frame's x ${(x0 / w).toFixed(3)}-${((x1 + 1) / w).toFixed(3)}, y ${(1 - (y1 + 1) / h).toFixed(3)}-${(1 - y0 / h).toFixed(3)} from the top`,
            });
          };
          /** flood the 4-connected patch of pixels where inSet holds from s0 (into `patch`); returns its size */
          const flood = (s0: number, inSet: (k: number) => boolean, edge: (k: number, kk: number) => void) => {
            let sp = 0;
            let n = 0;
            stack[sp++] = s0;
            mark[s0] = 1;
            while (sp) {
              const k = stack[--sp];
              patch[n++] = k;
              const x = k % w;
              const y = (k - x) / w;
              for (const [dx, dy] of N4) {
                const xx = x + dx;
                const yy = y + dy;
                const kk = xx < 0 || yy < 0 || xx >= w || yy >= h ? -1 : yy * w + xx;
                if (kk >= 0 && inSet(kk)) {
                  if (!mark[kk]) {
                    mark[kk] = 1;
                    stack[sp++] = kk;
                  }
                } else edge(k, kk);
              }
            }
            return n;
          };
          const box = (n: number) => {
            let x0 = w;
            let x1 = 0;
            let y0 = h;
            let y1 = 0;
            const skinP = new Map<number, number>();
            let zs = 0;
            for (let q = 0; q < n; q++) {
              const k = patch[q];
              const x = k % w;
              const y = (k - x) / w;
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = Math.max(y1, y);
              zs += z[k];
              skinP.set(code[k], (skinP.get(code[k]) ?? 0) + 1);
            }
            return { x0, x1, y0, y1, skinP, zSkin: zs / n };
          };
          // 1. a crack: a patch of an inner layer walled in by the figure's outer one, not in front of it: its skin in its
          // clothes (skin-through), and its undershirt in its overshirt, cardigan or robe (cloth-through)
          // (the parity test, SKIN_TOL.parity: of a patch's pixels, the share inside its clothes' solid, chs: the WIND_CH
          // channels counted, or, with `over`, just over their surface; an opening's view sees past them, outside)
          const crack = (isIn: (k: number) => boolean, isWall: (k: number) => boolean, enclosedMin: number, kind: string, what: string, chs: number[] = [], over?: Uint8Array) => {
            mark.fill(0);
            for (let s0 = 0; s0 < w * h; s0++) {
              if (mark[s0] || !isIn(s0)) continue;
              let gn = 0;
              let other = 0;
              let occl = 0;
              let fr = 0;
              let rim = 0;
              const clothP = new Map<number, number>();
              const n = flood(
                s0,
                (kk) => isIn(kk),
                (k, kk) => {
                  if (kk >= 0 && isWall(kk)) {
                    gn++;
                    // (the patch in front of the wall across this edge: an occluding edge, a hand over a jumper)
                    if (z[k] - z[kk] < -SKIN_TOL.edge) occl++;
                    // (the wall well in front of the patch across it: another limb's sleeve cutting it off)
                    if (z[kk] < z[k] - SKIN_TOL.front) fr++;
                    clothP.set(code[kk], (clothP.get(code[kk]) ?? 0) + 1);
                  } else {
                    other++;
                    if (kk < 0) rim++;
                  }
                },
              );
              if (n < SKIN_TOL.minPx || !gn) continue;
              const enclosed = gn / (gn + other);
              // (a patch the frame's edge cuts off isn't walled in: beyond the edge it may run on into what shows, a bare
              // forearm below its cuff at the bottom of the frame, toy-cloth: 18~enforce at 9.8 s)
              if (rim > 0 || enclosed < enclosedMin || occl / gn >= SKIN_TOL.occluding || fr / gn >= SKIN_TOL.frontShare) continue;
              let ins = 0;
              let inv = 0;
              let ov = 0;
              if (chs.length)
                for (let q = 0; q < n; q++) {
                  const k = patch[q];
                  let wn = 0;
                  for (const ch of chs) wn += wind[k * 4 + ch];
                  if (wn > 0.5) ins++;
                  else if (wn < -0.5) inv++;
                  else if (over?.[k]) ov++;
                }
              const deep = (ins + inv + ov) / n;
              if (chs.length && SKIN_TOL.parity > 0 && deep < SKIN_TOL.parity) continue;
              const B = box(n);
              const par = chs.length ? `; ${((ins / n) * 100).toFixed(0)}% of it inside the solid of ${what}, ${((inv / n) * 100).toFixed(0)}% inside out${over ? `, ${((ov / n) * 100).toFixed(0)}% just over them` : ''}` : '';
              report(n, 'through a crack', `${(enclosed * 100).toFixed(0)}% of its outline ${what}, ${((occl / gn) * 100).toFixed(0)}% of that edge with it in front, ${((fr / gn) * 100).toFixed(0)}% with ${what} ${SKIN_TOL.front * 100} cm or more in front of it${par}`, B.skinP, clothP, B.zSkin, B.x0, B.x1, B.y0, B.y1, kind);
            }
          };
          crack((k) => isSkin(code[k]), (k) => isCloth(code[k]), SKIN_TOL.enclosed, 'skin-through', 'its clothes', [0, 1, 2, 3], poke);
          const pieceOf = (v: number) => PIECES[(v % 100) - 1];
          crack(
            (k) => isCloth(code[k]) && pieceOf(code[k]) === 'top',
            (k) => isCloth(code[k]) && (pieceOf(code[k]) === 'outer' || pieceOf(code[k]) === 'trim'),
            SKIN_TOL.clothEnclosed,
            'cloth-through',
            'its outer layer',
            [WIND_CH.outer, WIND_CH.trim],
          );
          // (a garment's sleeve tube through its own body, toy-cloth's `part` 1 walled in by part 0 of the same piece: the
          // overshirt's sleeve through its shoulder stub, 08 at 13.6 s; one material, so only the part tells them apart)
          for (const pc of ['outer', 'top'])
            crack(
              (k) => isCloth(code[k]) && pieceOf(code[k]) === pc && part[k] === 1,
              (k) => isCloth(code[k]) && pieceOf(code[k]) === pc && part[k] === 0,
              SKIN_TOL.clothEnclosed,
              'cloth-through',
              `its ${pc}'s body`,
            );
          // 2. poking out: an island of skin on the outside of its clothes within POKE, walled in by them (where a neck or a
          // wrist meets the clothes the band of it on them runs on into more skin), with a core (not a hand's rim on a lap)
          mark.fill(0);
          for (let s0 = 0; s0 < w * h; s0++) {
            if (mark[s0] || !poke[s0]) continue;
            let gn = 0;
            let other = 0;
            let rim = 0;
            const n = flood(
              s0,
              (kk) => poke[kk] === 1,
              (_k, kk) => {
                if (kk >= 0 && isCloth(code[kk])) gn++;
                else {
                  other++;
                  if (kk < 0) rim++;
                }
              },
            );
            if (n < SKIN_TOL.minPx || rim > 0 || gn / Math.max(1, gn + other) < SKIN_TOL.enclosed) continue;
            // core: the pixels with all four neighbours in the patch
            let core = 0;
            for (let q = 0; q < n; q++) {
              const k = patch[q];
              const x = k % w;
              if (x > 0 && x < w - 1 && k >= w && k < w * (h - 1) && poke[k - 1] && poke[k + 1] && poke[k - w] && poke[k + w]) core++;
            }
            if (core < SKIN_TOL.pokeCore) continue;
            const B = box(n);
            const clothP = new Map<number, number>();
            let lift = 0;
            for (let q = 0; q < n; q++) {
              const k = patch[q];
              clothP.set(under.code[k], (clothP.get(under.code[k]) ?? 0) + 1);
              lift += under.z[k] - z[k];
            }
            report(n, 'poking out', `${((gn / (gn + other)) * 100).toFixed(0)}% of its outline its clothes, ${core} px of it more than a pixel in, ${((lift / n) * 100).toFixed(2)} cm out of the clothes on average`, B.skinP, clothP, B.zSkin, B.x0, B.x1, B.y0, B.y1);
          }
        });
      }
    } finally {
      api.fast = wasFast;
    }
    return { recs: out, seen };
  }

  /** at the pose now: how near anyone is to working opening o (a hand to a handle, or a push on the leaf to shut it) */
  function worked(o: Opening): { d: number; who: string; push: boolean; p: THREE.Vector3 } {
    const group = host.root.parent ?? host.root;
    group.updateMatrixWorld(true);
    cast ??= findCast(group);
    const on = cast.filter((c) => shown(c.root));
    const ps = host.qaFrame?.state.props[o];
    const spec = OPENINGS[o];
    const obj = OPENING_OBJ(host)[o];
    const val = (v: unknown) => valueOpen(o, v);
    const push = spec.shut === 'push' && val(ps?.value) < val(ps?.prev);
    let d = 1e9;
    let who = '';
    let p = V().setFromMatrixPosition(obj.matrixWorld);
    if (push) {
      const [a, b] = spec.leaf;
      const leaf = boxSolid(o, o, 'leaf', obj.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)), V((b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2));
      for (const c of on)
        for (const B of castSolids(c)) {
          if (!['hand', 'fore', 'torso', 'thigh'].includes(B.tag)) continue;
          const g = gapOf([B], leaf);
          if (g.g < d) {
            d = Math.max(0, g.g);
            who = c.actor;
            p = g.p;
          }
        }
    } else {
      const hw = Object.values(spec.handles).map((h) => V(...h!.pos).applyMatrix4(obj.matrixWorld));
      for (const c of on)
        for (const hs of castSolids(c).filter((x) => x.tag === 'hand'))
          for (const q of hw) {
            const dd = Math.max(0, hs.sd(q));
            if (dd < d) {
              d = dd;
              who = c.actor;
              p = q.clone();
            }
          }
    }
    return { d, who, push, p };
  }

  /** at the pose now: the nearest hand to the lamp's pull-cord bead (where the set has drawn it) */
  function workedLamp(): { d: number; who: string; push: boolean; p: THREE.Vector3 } {
    const group = host.root.parent ?? host.root;
    group.updateMatrixWorld(true);
    cast ??= findCast(group);
    const on = cast.filter((c) => shown(c.root));
    // the lamp's wall switch by the hall doorway (the plate's face)
    const bead = V(...DRESSING.switches[0]).add(V(0.01, 0, 0));
    let d = 1e9;
    let who = '';
    for (const c of on)
      for (const hs of castSolids(c).filter((x) => x.tag === 'hand')) {
        const dd = Math.max(0, hs.sd(bead));
        if (dd < d) {
          d = dd;
          who = c.actor;
        }
      }
    return { d, who, push: false, p: bead };
  }

  /** does the ray o + d·t (t in 0..tMax) pass through box b (slab test) */
  function rayBox(o: THREE.Vector3, d: THREE.Vector3, b: THREE.Box3, tMax: number) {
    let t0 = 0, t1 = tMax;
    for (const k of ['x', 'y', 'z'] as const) {
      const inv = 1 / (d[k] || 1e-9);
      let a = (b.min[k] - o[k]) * inv, c = (b.max[k] - o[k]) * inv;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) return false;
    }
    return true;
  }

  /** march a ray through the solids (sphere tracing their distance functions) to tMax: the first hit, or null */
  function march(o: THREE.Vector3, d: THREE.Vector3, solids: Solid[], tMax: number): { t: number; s: Solid; p: THREE.Vector3 } | null {
    let t = 0.02;
    const p = V();
    for (let i = 0; i < 64 && t < tMax; i++) {
      p.copy(o).addScaledVector(d, t);
      let best = Infinity;
      let who: Solid | null = null;
      for (const s of solids) {
        const v = s.sd(p);
        if (v < best) {
          best = v;
          who = s;
        }
      }
      if (best < 0.004 && who) return { t, s: who, p: p.clone() };
      t += Math.max(best, 0.004);
    }
    return null;
  }

  /**
   * the shot on screen (CAM_TOL): rays through a grid of the frame find what's near the lens (lens-near: anything;
   * foreground: one object that isn't a person); in a single or a close-up, the other character's props cut by the edge
   */
  function shotChecks(
    t: number,
    add: (kind: string, a: string, b: string, depth: number, p: THREE.Vector3, view?: THREE.Vector3, note?: string) => void,
    body: Map<string, Solid[]>,
    world: Solid[],
    propSolids: Map<string, Solid[]>,
    heldBy: Map<string, { who: string; side: 'L' | 'R' }>,
    f: StageFrame | undefined,
  ) {
    const cam = cin.camera as THREE.PerspectiveCamera;
    cam.updateMatrixWorld(true);
    const o = V().setFromMatrixPosition(cam.matrixWorld);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(cam.matrixWorld));
    // (the shot's lens: cin.shot() sets lens.fov, and the camera's own fov only follows it when a frame renders, so a fast
    // scan read a stale fov here)
    const tanV = Math.tan((cin.lens.fov * Math.PI) / 360);
    const tanH = tanV * cam.aspect;
    const people = [...body.entries()].flatMap(([who, ss]) => ss.map((s) => ({ s, who })));
    const reach = Math.max(CAM_TOL.fg, CAM_TOL.occ);
    const near = [...world, ...people.map((x) => x.s)].filter((s) => s.box.distanceToPoint(o) < reach);
    const peopleS = people.map((x) => x.s);
    const stage = (s: Solid) => s.tag === 'wall' || s.tag === 'table' || s.tag === 'chair' || s.name === 'table' || s.name === 'counter' || s.name === 'window glass';
    const occl = new Map<string, { n: number; whom: Map<string, number>; p: THREE.Vector3; t: number }>();
    const ownerOf = (s: Solid) => people.find((x) => x.s === s)?.who ?? (s.owner === 'prop' ? s.name : s.name);
    const isPerson = (s: Solid) => people.some((x) => x.s === s);
    const subject = f?.shot?.subject;
    const N = CAM_TOL.gx * CAM_TOL.gy;
    if (near.length) {
      const nearHits = new Map<string, { n: number; t: number; p: THREE.Vector3 }>();
      // other-in-single: rays whose first hit is the other actor or what they hold, in a single or a close on the subject
      // (a single or close the planner turned into an over-the-shoulder over the other, look.ts window.__toyPlayed, frames the
      // other as a soft 14-24% foreground on purpose: only a foreground past OTHER_OTS counts there)
      const played = (window as unknown as { __toyPlayed?: { t0: number; kind: string } }).__toyPlayed;
      const playedKind = played && f?.shot && Math.abs(played.t0 - f.shot.t0) < 1e-6 ? played.kind : f?.shot?.kind;
      const otherOf = f?.shot?.kind === 'single' || f?.shot?.kind === 'close' ? f?.shot?.other : undefined;
      const otherCap = playedKind === 'ots' ? CAM_TOL.otherOts : CAM_TOL.otherShare;
      let otherN = 0;
      let otherP: THREE.Vector3 | null = null;
      const otherWhat = new Set<string>();
      const fgHits = new Map<string, { n: number; t: number; p: THREE.Vector3 }>();
      let nearN = 0;
      for (let j = 0; j < CAM_TOL.gy; j++)
        for (let i = 0; i < CAM_TOL.gx; i++) {
          const u = ((i + 0.5) / CAM_TOL.gx) * 2 - 1, v = ((j + 0.5) / CAM_TOL.gy) * 2 - 1;
          const d = V(u * tanH, v * tanV, -1).normalize().applyQuaternion(q);
          const h = march(o, d, near, reach);
          if (!h) continue;
          const who = ownerOf(h.s);
          if (otherOf && (who === otherOf || (h.s.owner === 'prop' && heldBy.get(h.s.name)?.who === otherOf))) {
            otherN++;
            otherP ??= h.p;
            otherWhat.add(who === otherOf ? (h.s.tag === 'head' ? 'head' : 'body') : h.s.name);
          }
          // an object in front of someone: march on past it for a person
          if (!isPerson(h.s) && !stage(h.s) && h.t < CAM_TOL.occ && !(h.s.owner === 'prop' && heldBy.get(h.s.name))) {
            const o2 = o.clone().addScaledVector(d, h.t + 0.03);
            const h2 = march(o2, d, peopleS.filter((x) => x.box.distanceToPoint(o) < 7), 6);
            // (a person's own things in front of them are theirs to be behind: June at her laptop)
            const mine = (whom: string) => {
              if (h.s.owner !== 'prop') return false;
              const hd = body.get(whom)?.find((x) => x.tag === 'head');
              if (!hd) return false;
              // (where the prop stands: its base, not the middle of a part such as the laptop's lid)
              const c = V().setFromMatrixPosition(host.pr.props[h.s.name].obj.matrixWorld), hc = hd.box.getCenter(V());
              return Math.hypot(c.x - hc.x, c.z - hc.z) < CAM_TOL.edgeOwn;
            };
            if (h2 && !mine(ownerOf(h2.s))) {
              const whom = ownerOf(h2.s);
              const e = occl.get(who) ?? { n: 0, whom: new Map(), p: h.p, t: h.t };
              e.n++;
              e.whom.set(whom, (e.whom.get(whom) ?? 0) + 1);
              e.t = Math.min(e.t, h.t);
              occl.set(who, e);
            }
          }
          if (h.t > CAM_TOL.fg) continue;
          if (h.t < CAM_TOL.near) {
            nearN++;
            const e = nearHits.get(who) ?? { n: 0, t: Infinity, p: h.p };
            e.n++;
            if (h.t < e.t) (e.t = h.t), (e.p = h.p);
            nearHits.set(who, e);
          }
          // a person nearer than the object hides it; the subject's own held props are the shot's business
          if (!isPerson(h.s) && !(h.s.owner === 'prop' && heldBy.get(h.s.name)?.who === subject)) {
            const e = fgHits.get(who) ?? { n: 0, t: Infinity, p: h.p };
            e.n++;
            if (h.t < e.t) (e.t = h.t), (e.p = h.p);
            fgHits.set(who, e);
          }
        }
      if (otherOf && otherN / N >= otherCap && otherP)
        add('other-in-single', otherOf, `in ${subject ?? 'the'} ${f?.shot?.kind}`, otherN / N, otherP, undefined, `${otherOf} (${[...otherWhat].join(', ')}) on ${((otherN / N) * 100).toFixed(0)}% of the frame`);
      if (nearN / N >= CAM_TOL.nearShare) {
        const [who, e] = [...nearHits.entries()].sort((a, b) => b[1].n - a[1].n)[0];
        add('lens-near', who, 'lens', nearN / N, e.p, undefined, `${((nearN / N) * 100).toFixed(0)}% of the frame within ${(CAM_TOL.near * 100).toFixed(0)} cm of the lens (${who} at ${(e.t * 100).toFixed(0)} cm)`);
      }
      for (const [who, e] of fgHits)
        if (e.n / N >= CAM_TOL.fgShare) add('foreground', who, 'lens', e.n / N, e.p, undefined, `${who} fills ${((e.n / N) * 100).toFixed(0)}% of the frame at ${(e.t * 100).toFixed(0)} cm from the lens`);
      for (const [who, e] of occl)
        if (e.n >= CAM_TOL.occRays) {
          const whom = [...e.whom.entries()].sort((a, b) => b[1] - a[1])[0][0];
          add('occluder', who, whom, e.n / N, e.p, undefined, `${who} (${(e.t * 100).toFixed(0)} cm from the lens) in front of ${whom} on ${((e.n / N) * 100).toFixed(1)}% of the frame`);
        }
    }
    // the other character's props cut by the edge of a single or a close-up
    const kind = f?.shot?.kind;
    const other = f?.shot?.other;
    if ((kind === 'single' || kind === 'close') && other) {
      const head = body.get(other)?.find((x) => x.tag === 'head');
      const hc = head ? head.box.getCenter(V()) : null;
      const inv = cam.matrixWorldInverse;
      for (const [name, ss] of propSolids) {
        // (a prop in the other's hand: what stands on the table at their place is the room, and a single may show it)
        if (heldBy.get(name)?.who !== other) continue;
        let inN = 0, all = 0;
        let pin = V();
        for (const s of ss)
          for (const b of s.balls) {
            const c = b.c.clone().applyMatrix4(inv);
            all++;
            if (c.z >= -0.05) continue;
            const x = c.x / (-c.z * tanH), y = c.y / (-c.z * tanV);
            if (Math.abs(x) <= 1 && Math.abs(y) <= 1) {
              inN++;
              pin = b.c;
            }
          }
        if (all && inN / all >= CAM_TOL.edgeIn && inN / all <= CAM_TOL.edgeMax) add('edge-prop', name, `${other}'s, in ${subject ?? 'the'} ${kind}`, inN / all, pin, undefined, `${((inN / all) * 100).toFixed(0)}% of it in the frame, cut by the edge`);
      }
    }
  }

  /**
   * face-hidden (CAM_TOL.faceShare): a face turned to the camera and in the frame with a prop or a hand between it and the
   * lens (a held page read in front of the face, a mug, the laptop lid, a hand): rays from the lens to points on the face
   * (the eyes, the brows, the nose, the cheeks, the mouth, the chin) marched through every prop and every hand
   */
  function faceChecks(
    add: (kind: string, a: string, b: string, depth: number, p: THREE.Vector3, view?: THREE.Vector3, note?: string) => void,
    on: CharRef[],
    body: Map<string, Solid[]>,
    propSolids: Map<string, Solid[]>,
    heldBy: Map<string, { who: string; side: 'L' | 'R' }>,
  ) {
    const cam = cin.camera as THREE.PerspectiveCamera;
    const o = cam.position.clone();
    const qi = cam.quaternion.clone().invert();
    const tanV = Math.tan((cin.lens.fov * Math.PI) / 360);
    const tanH = tanV * cam.aspect;
    const props: { s: Solid; what: string }[] = [];
    for (const [name, ss] of propSolids) for (const s of ss) props.push({ s, what: name });
    for (const c of on) {
      // (their own hand is named apart: a rub of the eyes is acting, a hand held over the face while talking is not)
      // (a prop held at one's own mouth on purpose is the acting, not a hidden face: FACE_OWN)
      const qf = host.qaFrame as { t: number; scene?: { id: string } } | undefined;
      const asp = cam.aspect < 1 ? 'port' : 'land';
      const ownAt = (what: string) =>
        FACE_OWN_AT.some((w) => w.scene === qf?.scene?.id && w.actor === c.actor && w.prop === what && qf!.t >= w.t0 && qf!.t <= w.t1 && (!w.aspect || w.aspect === asp));
      const blockers = props.filter((b) => !((FACE_OWN.has(b.what) || ownAt(b.what)) && heldBy.get(b.what)?.who === c.actor));
      for (const [who, ss] of body) for (const s of ss) if (s.tag === 'hand') blockers.push({ s, what: who === c.actor ? 'own hand' : `${who}'s hand` });
      const F = FACE[c.id];
      const hm = c.head.matrixWorld;
      const cen = V(...F.cranium.c).applyMatrix4(hm);
      // the face's front surface in head space: the furthest forward of the cranium, jaw, chin and cheeks at (x, y)
      const ells = [F.cranium, F.jaw, F.chin, F.cheek, { c: [-F.cheek.c[0], F.cheek.c[1], F.cheek.c[2]] as [number, number, number], r: F.cheek.r }];
      /** the front surface at (x, y) and its normal (head space: the ellipsoid that's furthest forward there) */
      const zAt = (x: number, y: number) => {
        let z = -Infinity;
        let n = V(0, 0, 1);
        for (const e of ells) {
          const u = 1 - ((x - e.c[0]) / e.r[0]) ** 2 - ((y - e.c[1]) / e.r[1]) ** 2;
          if (u <= 0) continue;
          const zz = e.c[2] + e.r[2] * Math.sqrt(u);
          if (zz > z) {
            z = zz;
            n = V((x - e.c[0]) / e.r[0] ** 2, (y - e.c[1]) / e.r[1] ** 2, (zz - e.c[2]) / e.r[2] ** 2).normalize();
          }
        }
        return { z, n };
      };
      const hq = qWorld(c.head);
      const pts: [number, number][] = [
        [F.eye.x, F.eye.y], [-F.eye.x, F.eye.y], [F.brow.x, F.brow.y], [-F.brow.x, F.brow.y], [0, F.nose.y],
        [F.cheek.c[0], F.cheek.c[1]], [-F.cheek.c[0], F.cheek.c[1]], [0, F.mouth.y], [0, F.chin.c[1]],
      ];
      let facing = 0, hidden = 0;
      const by = new Map<string, number>();
      let at = cen;
      for (const [x, y] of pts) {
        const { z, n } = zAt(x, y);
        if (!isFinite(z)) continue;
        const P = V(x, y, z + 0.004).applyMatrix4(hm);
        const toCam = o.clone().sub(P);
        const dist = toCam.length();
        // turned to the lens (the face's own surface normal there), and inside the frame
        if (n.applyQuaternion(hq).dot(toCam.clone().multiplyScalar(1 / dist)) < 0.1) continue;
        const v = P.clone().sub(o).applyQuaternion(qi);
        if (v.z > -0.05 || Math.abs(v.x / -v.z) > tanH || Math.abs(v.y / -v.z) > tanV) continue;
        facing++;
        const d = P.clone().sub(o).multiplyScalar(1 / dist);
        const near = blockers.filter((b) => b.s.box.distanceToPoint(o) < dist && rayBox(o, d, b.s.box, dist - 0.02));
        if (!near.length) continue;
        const h = march(o, d, near.map((b) => b.s), dist - 0.02);
        if (!h) continue;
        hidden++;
        const what = near.find((b) => b.s === h.s)!.what;
        by.set(what, (by.get(what) ?? 0) + 1);
        at = P;
      }
      if (facing >= 4 && hidden / facing >= CAM_TOL.faceShare) {
        const what = [...by.entries()].sort((a, b) => b[1] - a[1])[0][0];
        add('face-hidden', c.actor, what, hidden / facing, at, undefined, `${what} between the lens and ${c.actor}'s face on ${hidden} of its ${facing} points in the frame`);
      }
    }
  }

  /** the face's points in head space (the faceChecks set), each on the front surface of the face's ellipsoids, with its normal */
  function facePoints(c: CharRef): { p: THREE.Vector3; n: THREE.Vector3; eye: boolean; name: string }[] {
    const F = FACE[c.id];
    const hm = c.head.matrixWorld;
    const hq = qWorld(c.head);
    const ells = [F.cranium, F.jaw, F.chin, F.cheek, { c: [-F.cheek.c[0], F.cheek.c[1], F.cheek.c[2]] as [number, number, number], r: F.cheek.r }];
    const zAt = (x: number, y: number) => {
      let z = -Infinity;
      let n = V(0, 0, 1);
      for (const e of ells) {
        const u = 1 - ((x - e.c[0]) / e.r[0]) ** 2 - ((y - e.c[1]) / e.r[1]) ** 2;
        if (u <= 0) continue;
        const zz = e.c[2] + e.r[2] * Math.sqrt(u);
        if (zz > z) {
          z = zz;
          n = V((x - e.c[0]) / e.r[0] ** 2, (y - e.c[1]) / e.r[1] ** 2, (zz - e.c[2]) / e.r[2] ** 2).normalize();
        }
      }
      return { z, n };
    };
    // (head space +x is the character's own left)
    const pts: [number, number, boolean, string][] = [
      [F.eye.x, F.eye.y, true, 'eyeL'], [-F.eye.x, F.eye.y, true, 'eyeR'], [F.brow.x, F.brow.y, false, 'browL'], [-F.brow.x, F.brow.y, false, 'browR'], [0, F.nose.y, false, 'nose'],
      [F.cheek.c[0], F.cheek.c[1], false, 'cheekL'], [-F.cheek.c[0], F.cheek.c[1], false, 'cheekR'], [0, F.mouth.y, false, 'mouth'], [0, F.chin.c[1], false, 'chin'],
      [F.cheek.c[0] * 1.6, F.eye.y, false, 'templeL'], [-F.cheek.c[0] * 1.6, F.eye.y, false, 'templeR'],
    ];
    const out: { p: THREE.Vector3; n: THREE.Vector3; eye: boolean; name: string }[] = [];
    for (const [x, y, eye, name] of pts) {
      const { z, n } = zAt(x, y);
      if (!isFinite(z)) continue;
      out.push({ p: V(x, y, z + 0.004).applyMatrix4(hm), n: n.applyQuaternion(hq), eye, name });
    }
    return out;
  }

  /** framing (FRAMING): faces cut by the frame's edge, the subject's eye-line out of its band, a single's crown cut */
  function frameChecks(add: (kind: string, a: string, b: string, depth: number, p: THREE.Vector3, view?: THREE.Vector3, note?: string) => void, on: CharRef[], f: StageFrame | undefined) {
    const cam = cin.camera as THREE.PerspectiveCamera;
    const o = cam.position.clone();
    const qi = cam.quaternion.clone().invert();
    const tanV = Math.tan((cin.lens.fov * Math.PI) / 360);
    const tanH = tanV * cam.aspect;
    const asp = cam.aspect < 1 ? 'port' : 'land';
    /** screen position: u 0..1 left to right, v 0..1 top to bottom; null behind the lens */
    const scr = (p: THREE.Vector3) => {
      const v = p.clone().sub(o).applyQuaternion(qi);
      if (v.z > -0.05) return null;
      return { u: 0.5 + (v.x / -v.z) / tanH / 2, v: 0.5 - (v.y / -v.z) / tanV / 2 };
    };
    const inside = (s: { u: number; v: number } | null) => !!s && s.u >= 0 && s.u <= 1 && s.v >= 0 && s.v <= 1;
    const shot = f?.shot;
    const played = (window as unknown as { __toyPlayed?: { t0: number; kind: string } }).__toyPlayed;
    const kind = played && shot && Math.abs(played.t0 - shot.t0) < 1e-6 ? played.kind : shot?.kind;
    for (const c of on) {
      const pts = facePoints(c);
      const facing = pts.filter((x) => x.n.dot(o.clone().sub(x.p).normalize()) > 0.1);
      const eyes = pts.filter((x) => x.eye).map((x) => scr(x.p));
      if (facing.length < 4 || !eyes.every(inside)) continue;
      const subj = shot?.subject === c.actor && (kind === 'single' || kind === 'close' || kind === 'ots');
      const out = facing.filter((x) => !inside(scr(x.p)));
      // (the other's sliver at the edge of a single, close or OTS is that shot's grammar: other-in-single judges it)
      const judged = subj || !(kind === 'single' || kind === 'close' || kind === 'ots' || kind === 'insert');
      if (judged && out.length / facing.length >= FRAMING.cut) {
        const sides = out.map((x) => scr(x.p)!).map((s) => (s.u < 0 ? 'left' : s.u > 1 ? 'right' : s.v < 0 ? 'top' : 'bottom'));
        const side = ['left', 'right', 'top', 'bottom'].sort((a, b) => sides.filter((x) => x === b).length - sides.filter((x) => x === a).length)[0];
        // (a close may crop the brow at the top on purpose; the chin and the cheeks at the sides never)
        if (!(side === 'top' && kind === 'close'))
          add('framing', c.actor, `face cut (${side})`, out.length / facing.length, out[0].p, undefined, `${c.actor}'s face cut by the ${side} edge in a ${kind ?? 'shot'}${subj ? ' on them' : ''}: ${out.length} of its ${facing.length} points turned to the lens are outside the frame`);
      }
      if (!subj) continue;
      const ev = (eyes[0]!.v + eyes[1]!.v) / 2;
      const [lo, hi] = FRAMING.eyes[asp];
      if (ev < lo || ev > hi) add('framing', c.actor, ev > hi ? 'eyes low' : 'eyes high', ev > hi ? ev - hi : lo - ev, pts.find((x) => x.eye)!.p, undefined, `${c.actor}'s eye-line at ${(ev * 100).toFixed(0)}% from the top in a ${asp} ${kind} on them (the band ${(lo * 100).toFixed(0)}-${(hi * 100).toFixed(0)}%)`);
      if (kind === 'single') {
        const F = FACE[c.id].cranium;
        const crown = scr(V(F.c[0], F.c[1] + F.r[1], F.c[2]).applyMatrix4(c.head.matrixWorld));
        if (crown && crown.v < -FRAMING.crown) add('framing', c.actor, 'crown cut', -crown.v, pts[0].p, undefined, `${c.actor}'s crown ${(-crown.v * 100).toFixed(0)}% of the frame above its top edge in a ${asp} single on them`);
      }
    }
  }

  /** lip-cross's view (FACE_QA.lip*): the 'face' mesh alone, orthographic from straight in front of the mouth in head space,
   *  front faces only. Per column (top-down), how far the lower lip ('lip' -1) shows ABOVE an upper-lip (+1) pixel below it,
   *  in m: a column counts as crossed past FACE_QA.lipDepth (a pixel's sliver where the lips meet is the seam, not a cross).
   *  null when the figure has no 'face' mesh with a 'lip' code (the old face). */
  function lipFront(c: CharRef) {
    let faceMesh: THREE.Mesh | null = null;
    c.head.traverse((x) => {
      if ((x as THREE.Mesh).isMesh && x.name === 'face' && (x as THREE.Mesh).geometry.getAttribute('lip')) faceMesh = x as THREE.Mesh;
    });
    if (!faceMesh) return null;
    const F = FACE[c.id];
    const hw = F.mouth.hw * FACE_QA.lipView;
    const hh = (hw * FACE_QA.lipH) / FACE_QA.lipW;
    const oc = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 0.5);
    oc.matrixAutoUpdate = false;
    // (0.25 in front of the mouth, looking back along the head's -Z; the head's own scale carries the units)
    oc.matrix.copy(c.head.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, F.mouth.y, 0.25));
    oc.updateMatrixWorld(true);
    oc.updateProjectionMatrix();
    const L = idPass([c], false, undefined, { cam: oc, w: FACE_QA.lipW, h: FACE_QA.lipH, only: (piece, who) => who === 0 && piece === 'face' });
    // one pixel's height in m (the head's world scale times head units)
    const pxM = ((2 * hh) / L.h) * new THREE.Vector3().setFromMatrixScale(c.head.matrixWorld).y;
    let both = 0, crossed = 0, worst = 0;
    const cols: number[] = [];
    for (let x = 0; x < L.w; x++) {
      // top-down (rows are bottom-up): the top lower-lip row, and the lowest upper-lip row below it
      let topL = -1, lowU = -1, hasU = false, hasL = false;
      for (let y = L.h - 1; y >= 0; y--) {
        const k = y * L.w + x;
        if (!L.code[k] || !L.front[k]) continue;
        if (L.lip[k] === -1) {
          hasL = true;
          if (topL < 0) topL = y;
        } else if (L.lip[k] === 1) {
          hasU = true;
          if (topL >= 0) lowU = y;
        }
      }
      const d = lowU >= 0 ? (topL - lowU) * pxM : 0;
      cols.push(d);
      if (hasU && hasL) both++;
      if (d >= FACE_QA.lipDepth) crossed++;
      worst = Math.max(worst, d);
    }
    return { L, oc, pxM, both, crossed, worst, cols };
  }

  /** the face pass (FACE_QA): teeth or tongue through the lips or the chin, eyeballs through their lids */
  function facePass(on: CharRef[], t: number, tag: string, out: QARecord[]) {
    const cam0 = cin.camera as THREE.PerspectiveCamera;
    cam0.updateMatrixWorld(true);
    const o = V().setFromMatrixPosition(cam0.matrixWorld);
    const qi = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(cam0.matrixWorld)).invert();
    const tanV0 = Math.tan((cin.lens.fov * Math.PI) / 360);
    /** the head's height on screen, as a share of the frame (the cranium's top to the chin's bottom) */
    const headShare = (c: CharRef) => {
      const F = FACE[c.id];
      const ys: number[] = [];
      for (const p of [V(F.cranium.c[0], F.cranium.c[1] + F.cranium.r[1], F.cranium.c[2]), V(F.chin.c[0], F.chin.c[1] - F.chin.r[1], F.chin.c[2])]) {
        const v = p.applyMatrix4(c.head.matrixWorld).sub(o).applyQuaternion(qi);
        if (v.z > -0.05) return 0;
        ys.push(v.y / -v.z / tanV0 / 2);
      }
      return Math.abs(ys[0] - ys[1]);
    };
    const big = on.filter((c) => headShare(c) >= FACE_QA.minHead);
    if (!big.length) return;
    const A = idPass(big);
    const B = idPass(big, false, new Set(INNER_PIECES));
    const { w, h, cam } = A;
    const tanV = Math.tan((cam.fov * Math.PI) / 360), tanH = tanV * cam.aspect;
    const world = (k: number, zz: number) => {
      const x = k % w, y = Math.floor(k / w);
      return V((((x + 0.5) / w) * 2 - 1) * tanH * zz, (((y + 0.5) / h) * 2 - 1) * tanV * zz, -zz).applyMatrix4(cam.matrixWorld);
    };
    big.forEach((c, ai) => {
      const teeth = new Set(['teethU', 'teethD', 'tongue'].map((n) => idCode(ai, n)));
      const ball = idCode(ai, 'ball');
      const face = idCode(ai, 'face');
      const lids = new Set([idCode(ai, 'lidU'), idCode(ai, 'lidD')]);
      // per class: px, the deepest poke, where
      const hit = new Map<string, { n: number; d: number; k: number }>();
      const note = (key: string, k: number, d: number) => {
        const e = hit.get(key) ?? { n: 0, d: 0, k };
        e.n++;
        if (d > e.d) {
          e.d = d;
          e.k = k;
        }
        hit.set(key, e);
      };
      const mouthY = V(0, FACE[c.id].mouth.y, 0).applyMatrix4(c.head.matrixWorld).y;
      for (let k = 0; k < w * h; k++) {
        const a = A.code[k];
        if (teeth.has(a)) {
          if (B.code[k] !== face || !B.front[k]) continue;
          const d = B.z[k] - A.z[k];
          if (d <= 0 || d > FACE_QA.teeth || Math.abs(B.lip[k]) > 1) continue;
          const where = B.lip[k] !== 0 ? 'the lips' : world(k, A.z[k]).y < mouthY ? 'the chin' : 'a cheek';
          note(`${PIECES[(a % 100) - 1]}|${where}`, k, d);
        } else if (a === ball) {
          if (!lids.has(B.code[k]) || !B.front[k]) continue;
          const d = B.z[k] - A.z[k];
          if (d <= 0 || d > FACE_QA.lid) continue;
          note(`ball|${PIECES[(B.code[k] % 100) - 1]}`, k, d);
        }
      }
      const facePx = headShare(c) * h;
      // ---- the lips through each other: the face mesh alone, from straight in front of the mouth (head space)
      const X = lipFront(c);
      if (X && X.both >= 4 && X.crossed / X.both >= FACE_QA.lipShare) {
        const F = FACE[c.id];
        const p = V(0, F.mouth.y, 0).applyMatrix4(c.head.matrixWorld);
        out.push({
          t: +t.toFixed(3),
          kind: 'lip-cross',
          a: `${c.actor}.lips`,
          // (a head-space view: the same in either aspect, so it isn't tagged by one)
          b: 'front view',
          depth: +(X.crossed / X.both).toFixed(3),
          p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)],
          note: `the lower lip above the upper by up to ${(X.worst * 1000).toFixed(1)} mm in ${X.crossed} of the mouth's ${X.both} columns, seen from straight in front`,
        });
      }
      for (const [key, e] of hit) {
        if (e.n < FACE_QA.minPx) continue;
        const [what, through] = key.split('|');
        const p = world(e.k, A.z[e.k]);
        const kind = what === 'ball' ? 'lid-through' : 'teeth-through';
        out.push({
          t: +t.toFixed(3),
          kind,
          a: `${c.actor}.${what === 'ball' ? 'eye' : what}`,
          b: `${through} (${tag})`,
          depth: +(e.n / Math.max(1, facePx * facePx)).toFixed(4),
          p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)],
          note: `${what === 'ball' ? 'the eyeball' : `the ${what}`} through ${through}: ${e.n} px at ${w}x${h} (the face ${facePx.toFixed(0)} px high), up to ${(e.d * 1000).toFixed(1)} mm in front of it`,
        });
      }
    });
  }

  /** twinning (TWIN): one actor's arms mirroring each other, and two actors in the same or mirrored pose, in the frame */
  function twinChecks(add: (kind: string, a: string, b: string, depth: number, p: THREE.Vector3, view?: THREE.Vector3, note?: string) => void, on: CharRef[], seat: (id: string) => string | null) {
    const cam = cin.camera as THREE.PerspectiveCamera;
    const o = cam.position.clone();
    const qi = cam.quaternion.clone().invert();
    const tanV = Math.tan((cin.lens.fov * Math.PI) / 360);
    const tanH = tanV * cam.aspect;
    const inFrame = (p: THREE.Vector3) => {
      const v = p.clone().sub(o).applyQuaternion(qi);
      return v.z < -0.05 && Math.abs(v.x / -v.z) < tanH && Math.abs(v.y / -v.z) < tanV;
    };
    const jw = (c: CharRef, b: string) => pWorld(c.bones[b]);
    const sJune = DIMS.june.S;
    // ---- one actor's arms
    for (const c of on) {
      const k = DIMS[c.id].S / sJune;
      const wL = jw(c, 'handL'), wR = jw(c, 'handR');
      if (!inFrame(wL) || !inFrame(wR)) continue;
      const chest = c.bones.chest.matrixWorld;
      const inv = chest.clone().invert();
      const loc = (p: THREE.Vector3) => p.clone().applyMatrix4(inv);
      const mir = (v: THREE.Vector3) => V(-v.x, v.y, v.z);
      // (the chest bone's world matrix carries the root's scale: local lengths are in figure units, so go back to metres)
      const S = sWorld(c.root);
      const dW = mir(loc(wL)).distanceTo(loc(wR)) * S;
      const dE = mir(loc(jw(c, 'foreL'))).distanceTo(loc(jw(c, 'foreR'))) * S;
      if (dW > TWIN.wrist * k || dE > TWIN.elbow * k) continue;
      const hL = c.hands.L?.frame, hR = c.hands.R?.frame;
      if (!hL || !hR) continue;
      const cq = qWorld(c.bones.chest).invert();
      const dirIn = (f: THREE.Object3D, ax: THREE.Vector3) => ax.clone().applyQuaternion(qWorld(f)).applyQuaternion(cq);
      // (the left hand is the right one mirrored in x: its fingers' way and its back mirror through the chest's midplane)
      const turn = Math.max(mir(dirIn(hL, V(0, 0, 1))).angleTo(dirIn(hR, V(0, 0, 1))), mir(dirIn(hL, V(0, 1, 0))).angleTo(dirIn(hR, V(0, 1, 0))));
      if (turn > TWIN.turn) continue;
      const alike = 1 - Math.max(dW / (TWIN.wrist * k), dE / (TWIN.elbow * k), turn / TWIN.turn);
      // where the hands are: hanging at the sides, on the lap, on the table, or up in a gesture
      const hip = jw(c, 'hips');
      const yW = (wL.y + wR.y) / 2;
      const sat = seat(c.actor);
      const where = sat
        ? Math.abs(yW - TABLE.top) < 0.08 ? 'on the table' : yW < hip.y + 0.15 ? 'on the lap' : 'up'
        : yW < hip.y + 0.05 && Math.abs(loc(wL).x * S) > 0.12 * k ? 'hanging at the sides' : 'up';
      add('twin-hands', c.actor, 'own hands', alike, wL.clone().add(wR).multiplyScalar(0.5), undefined, `${c.actor}'s hands mirror each other (${where}): wrists ${(dW * 100).toFixed(1)} cm, elbows ${(dE * 100).toFixed(1)} cm, turn ${((turn * 180) / Math.PI).toFixed(0)}° from the mirror`);
    }
    // ---- two actors
    const segs: [string, string, string][] = [
      ['spine', 'hips', 'chest'], ['neck', 'neck', 'head'],
      ['upperL', 'upperL', 'foreL'], ['foreL', 'foreL', 'handL'], ['upperR', 'upperR', 'foreR'], ['foreR', 'foreR', 'handR'],
      ['thighL', 'thighL', 'shinL'], ['shinL', 'shinL', 'footL'], ['thighR', 'thighR', 'shinR'], ['shinR', 'shinR', 'footR'],
    ];
    const desc = (c: CharRef) => {
      const fwd = V(0, 0, 1).applyQuaternion(c.bones.hips.quaternion).applyQuaternion(qWorld(c.root)).setY(0).normalize();
      const yaw = Math.atan2(fwd.x, fwd.z);
      const qy = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -yaw);
      const d: Record<string, THREE.Vector3> = {};
      for (const [n, a, b] of segs) d[n] = jw(c, b).sub(jw(c, a)).normalize().applyQuaternion(qy);
      d.headF = V(0, 0, 1).applyQuaternion(qWorld(c.head)).applyQuaternion(qy);
      d.headU = V(0, 1, 0).applyQuaternion(qWorld(c.head)).applyQuaternion(qy);
      return d;
    };
    const vis = on.filter((c) => inFrame(jw(c, 'head')) && inFrame(jw(c, 'chest')));
    for (let i = 0; i < vis.length; i++)
      for (let j = i + 1; j < vis.length; j++) {
        const A = desc(vis[i]), B = desc(vis[j]);
        const keys = Object.keys(A);
        const swap = (n: string) => (n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n);
        let same = 0, mirr = 0;
        for (const n of keys) {
          same += A[n].angleTo(B[n]);
          const m = B[swap(n)];
          mirr += A[n].angleTo(V(-m.x, m.y, m.z));
        }
        same /= keys.length;
        mirr /= keys.length;
        const best = Math.min(same, mirr);
        if (best > TWIN.pose) continue;
        const [a, b] = [vis[i].actor, vis[j].actor].sort();
        const how = same <= mirr ? 'the same pose' : 'mirrored poses';
        add('twin-pose', a, b, 1 - best / TWIN.pose, jw(vis[i], 'chest').add(jw(vis[j], 'chest')).multiplyScalar(0.5), undefined, `${a} and ${b} in ${how}: their limbs, spine and heads ${((best * 180) / Math.PI).toFixed(0)}° apart on average`);
      }
  }

  function probe(t: number): QARecord[] {
    const recs: QARecord[] = [];
    const group = host.root.parent ?? host.root;
    group.updateMatrixWorld(true);
    cast ??= findCast(group);
    const f = host.qaFrame;
    const state = f?.state;
    const P = (v: THREE.Vector3): [number, number, number] => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
    const add = (kind: string, a: string, b: string, depth: number, p: THREE.Vector3, view?: THREE.Vector3, note?: string) =>
      recs.push({ t: +t.toFixed(3), kind, a, b, depth: +depth.toFixed(4), p: P(p), view: view ? P(view) : undefined, note });

    // ---- who is on stage, their solids, and which way they face
    const on = cast.filter((c) => shown(c.root));
    const body = new Map<string, Solid[]>();
    const facing = new Map<string, THREE.Vector3>();
    for (const c of on) {
      body.set(c.actor, castSolids(c));
      facing.set(c.actor, V(0, 0, 1).applyQuaternion(c.bones.hips.quaternion).setY(0).normalize());
    }
    const actorState = (id: string) => state?.actors[id];
    const seatedIn = (id: string): string | null => {
      const a = actorState(id);
      if (!a) return null;
      const seat = a.to === 'chair-june' || a.to === 'chair-felix' ? a.to : a.from === 'chair-june' || a.from === 'chair-felix' ? a.from : null;
      if (!seat) return null;
      return a.posture === 'sit' || a.postureU < 1 ? seat : null;
    };

    // ---- the moving set: chairs, openings, props (live matrices)
    const live: Solid[] = [];
    for (const [id, g] of Object.entries(host.furniture.chairs)) {
      const m = g.matrixWorld;
      live.push(...shapeSolids(id, id, 'chair', m, [
        { k: 'box', c: [0, SEAT_Y - CHAIR.seatThick / 2, 0], h: [CHAIR.seatW / 2, CHAIR.seatThick / 2, CHAIR.seatD / 2] },
        { k: 'box', c: [0, CHAIR.backTop - 0.08, -0.168], h: [0.2, 0.08, 0.038] },
      ]));
    }
    const openObj = OPENING_OBJ(host);
    const openNow = {} as Record<Opening, number>;
    for (const o of OPENING_NAMES) {
      const spec = OPENINGS[o];
      const obj = openObj[o];
      openNow[o] = Math.abs(obj.rotation.y) / spec.openAngle;
      const [a, b] = spec.leaf;
      live.push(boxSolid(o, o, 'leaf', obj.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)), V((b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2)));
    }
    // held props: what the set was handed this sub-frame (a grip matrix per prop)
    const heldBy = new Map<string, { who: string; side: 'L' | 'R'; gap: number }>();
    const propSolids = new Map<string, Solid[]>();
    for (const [name, rig] of Object.entries(host.pr.props)) {
      if (!shown(rig.obj)) continue;
      const sh = PROP_SHAPES[name];
      if (!sh) continue;
      const ss = shapeSolids(name, 'prop', name, rig.obj.matrixWorld, sh);
      if (name === 'laptop') ss.push(boxSolid(name, 'prop', name, host.pr.lid.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.0035, 0.11)), V(0.16, 0.0035, 0.11)));
      propSolids.set(name, ss);
      const g = host.qaHeld?.get(name);
      if (!g) continue;
      // the holder: whoever the Blocking says holds it (else anyone), by the hand nearest the prop's surface
      // (not the grip point: a left hand's hold arrives as the right-hand grip's matrix, mirrored back)
      const owner = state ? Object.values(state.actors).find((a) => a.hold.L === name || a.hold.R === name)?.id : undefined;
      let best: { who: string; side: 'L' | 'R'; gap: number } | null = null;
      for (const c of on) {
        if (owner && c.actor !== owner) continue;
        for (const s of ['L', 'R'] as const) {
          const hs = body.get(c.actor)!.filter((x) => x.tag === 'hand' && x.side === s);
          let gmin = 1e9;
          for (const S of ss) gmin = Math.min(gmin, gapOf(hs, S).g);
          if (!best || gmin < best.gap) best = { who: c.actor, side: s, gap: gmin };
        }
      }
      if (best) heldBy.set(name, best);
    }
    const holderOf = (prop: string) => heldBy.get(prop);

    // ---- 1. bodies against the set and the props
    const setAll = [...SET, ...live];
    for (const c of on) {
      const seat = seatedIn(c.actor);
      for (const B of body.get(c.actor)!) {
        for (const S of setAll) {
          // (one's own chair while sitting into it, sitting or getting up: the body, the thighs and the upper arms may meet
          // it (the curved backrest's tips wrap round a seated back to the elbows); shins, feet, forearms and hands through
          // its seat or back are reported, and the whole chair on the walk to it: June's legs went through her slid-out
          // chair's seat at 01 36.95-37.20 under a skip of the whole chair from the walk's start, critic r9/r10)
          if (S.owner === seat && (B.tag === 'torso' || B.tag === 'thigh' || B.tag === 'upper')) continue;
          if (!B.box.intersectsBox(S.box)) continue;
          let allow = 0;
          if (S.tag === 'leaf' && B.tag === 'hand' && state?.props[S.owner]?.by === c.actor) allow = QA_TOL.handle;
          const r = depthOf(B, S);
          if (r.d > QA_TOL.depth + allow) add('penetration', B.name, S.name, r.d, r.p, facing.get(c.actor));
        }
        for (const [name, ss] of propSolids) {
          const h = holderOf(name);
          const mine = h && h.who === c.actor;
          for (const S of ss) {
            if (!B.box.intersectsBox(S.box)) continue;
            const r = depthOf(B, S);
            // fingers wrap what they hold; anything else of the holder's against it is 'held-inside' below
            if (mine && B.tag === 'hand') {
              if (r.d > QA_TOL.depth + QA_TOL.grip) add('penetration', B.name, `${name} (held)`, r.d, r.p, facing.get(c.actor), 'fingers deep in the held prop');
              continue;
            }
            if (h && r.d > QA_TOL.depth) {
              add('held-inside', `${name} (held by ${h.who})`, B.name, r.d, r.p, facing.get(c.actor));
              continue;
            }
            // (the fingers of the hand that just let go open over the withdrawal: they keep the grip's allowance)
            const lg = letGo.get(name);
            const opening = B.tag === 'hand' && ((prev?.props?.[name]?.held?.who === c.actor && prev.props[name].held!.side === B.side) || (lg && lg.who === c.actor && lg.side === B.side && t - lg.t <= QA_TOL.letGo));
            // (and the hand closing on it: the Blocking has the actor holding the prop while it is still on its way into
            // the grip, the fingers wrapping it as they arrive: 01's glass at 92.38 s, 13's at 61.3 s)
            const hs = actorState(c.actor)?.hold;
            // (either hand: the Blocking's side is the script's, `hold glass` is R, while the cast takes it with the near hand)
            const closing = B.tag === 'hand' && (hs?.L === name || hs?.R === name);
            if (!h && r.d > QA_TOL.depth + (opening || closing ? QA_TOL.grip : 0))
              add('penetration', B.name, name, r.d, r.p, facing.get(c.actor), opening ? 'fingers deep in the prop just let go' : closing ? 'fingers deep in the prop being taken up' : undefined);
          }
        }
      }
    }

    // ---- 2. self: arms through the torso and each other, legs through each other
    for (const c of on) {
      const parts = body.get(c.actor)!;
      const torso = parts.filter((x) => x.tag === 'torso');
      const head = parts.filter((x) => x.tag === 'head');
      const arm = (s: 'L' | 'R') => parts.filter((x) => x.side === s && (x.tag === 'fore' || x.tag === 'hand'));
      const upper = (s: 'L' | 'R') => parts.filter((x) => x.side === s && x.tag === 'upper');
      // (the face's front: the cranium alone left the jaw, chin and cheeks out, and 16's facepalm at 45.4-46.3 s sank the
      // palm into the face, the eye drawn over it, with only face-hidden to see it)
      const faceFront = (() => {
        const F = FACE[c.id];
        const k = sWorld(c.head), hq = qWorld(c.head);
        const e = (n: string, x: { c: [number, number, number]; r: [number, number, number] }) =>
          ellSolid(`${c.actor}.${n}`, c.actor, 'face', V(...x.c).applyMatrix4(c.head.matrixWorld), hq, V(x.r[0] * k, x.r[1] * k, x.r[2] * k));
        return [e('jaw', F.jaw), e('chin', F.chin), e('cheekL', F.cheek), e('cheekR', { c: [-F.cheek.c[0], F.cheek.c[1], F.cheek.c[2]], r: F.cheek.r })];
      })();
      const lowerFace = lowerFaceSolid(c);
      for (const s of ['L', 'R'] as const) {
        const o = s === 'L' ? 'R' : 'L';
        // the forearm's elbow third and the upper arm's shoulder half blend into the body: skip their balls there
        for (const A of [...arm(s), ...upper(s)]) {
          const first = A.balls[0].c;
          const len = A.balls[A.balls.length - 1].c.distanceTo(first);
          const skipNear = A.tag === 'upper' ? 0.55 : A.tag === 'fore' ? 0.3 : 0;
          const skip = (b: Ball) => b.c.distanceTo(first) < len * skipNear;
          for (const T of torso) {
            if (!A.box.intersectsBox(T.box)) continue;
            const r = depthOf(A, T, skip);
            // the upper arm hangs against the side and the sculpt blends them: only deep overlaps count there
            const allow = A.tag === 'upper' ? QA_TOL.upperArm : 0;
            if (r.d > QA_TOL.depth + allow) add('self', A.name, T.name, r.d, r.p, facing.get(c.actor));
          }
          if (A.tag === 'hand')
            for (const Hd of head) {
              const r = depthOf(A, Hd);
              if (r.d > QA_TOL.depth + QA_TOL.head) add('self', A.name, Hd.name, r.d, r.p, facing.get(c.actor), 'hand into the head');
            }
          if (A.tag === 'hand' && A.box.intersectsBox(lowerFace.box)) {
            const r = depthOf(A, lowerFace);
            if (r.d > QA_TOL.depth + QA_TOL.face) add('self', A.name, lowerFace.name, r.d, r.p, facing.get(c.actor), 'hand into the lower face (as sculpted)');
          }
          if (A.tag === 'hand')
            for (const Fs of faceFront) {
              if (!A.box.intersectsBox(Fs.box)) continue;
              const r = depthOf(A, Fs);
              if (r.d > QA_TOL.depth + QA_TOL.face) add('self', A.name, Fs.name, r.d, r.p, facing.get(c.actor), 'hand into the face');
            }
        }
        if (s === 'L')
          for (const A of [...arm('L'), ...upper('L')])
            for (const B of [...arm(o), ...upper(o)]) {
              if (!A.box.intersectsBox(B.box)) continue;
              const r = depthOf(A, B);
              if (r.d > QA_TOL.depth) add('self', A.name, B.name, r.d, r.p, facing.get(c.actor), 'arm through arm');
            }
      }
      // fingers through fingers (one hand's digits; the palm and each segment's knuckle end left out)
      for (const s of ['L', 'R'] as const) {
        const digs = parts.filter((x) => x.tag === 'hand' && x.side === s && x.digit && x.digit !== 'palm');
        const worst = new Map<string, { d: number; p: THREE.Vector3 }>();
        for (let i = 0; i < digs.length; i++)
          for (let j = i + 1; j < digs.length; j++) {
            const A = digs[i], B = digs[j];
            if (A.digit === B.digit || !A.box.intersectsBox(B.box)) continue;
            const a0 = A.balls[0].c, aL = A.balls[A.balls.length - 1].c.distanceTo(a0);
            const b0 = B.balls[0].c, bL = B.balls[B.balls.length - 1].c.distanceTo(b0);
            // (each ball's depth into the other, past the knuckle share of its own segment)
            let d = -1e9;
            let p = a0;
            for (const b of A.balls) if (b.c.distanceTo(a0) >= aL * TWIN.fingerRoot) { const k = b.r - B.sd(b.c); if (k > d) { d = k; p = b.c; } }
            for (const b of B.balls) if (b.c.distanceTo(b0) >= bL * TWIN.fingerRoot) { const k = b.r - A.sd(b.c); if (k > d) { d = k; p = b.c; } }
            const key = [A.digit, B.digit].sort().join('|');
            if (d > TWIN.finger && d > (worst.get(key)?.d ?? -1)) worst.set(key, { d, p: p.clone() });
          }
        for (const [key, w] of worst) {
          const [da, db] = key.split('|');
          add('finger-through', `${c.actor}.hand${s}.${da}`, `${c.actor}.hand${s}.${db}`, w.d, w.p, facing.get(c.actor), `the ${da} and the ${db} through each other`);
        }
      }
      const leg = (s: 'L' | 'R') => parts.filter((x) => x.side === s && (x.tag === 'thigh' || x.tag === 'shin' || x.tag === 'foot'));
      for (const A of leg('L'))
        for (const B of leg('R')) {
          if (!A.box.intersectsBox(B.box)) continue;
          // the thighs meet at the hips
          const skip = A.tag === 'thigh' && B.tag === 'thigh' ? (b: Ball) => b.c.distanceTo(A.balls[0].c) < 0.12 : undefined;
          const r = depthOf(A, B, skip);
          if (r.d > QA_TOL.depth + (A.tag === 'thigh' && B.tag === 'thigh' ? 0.01 : 0)) add('self', A.name, B.name, r.d, r.p, facing.get(c.actor), 'leg through leg');
        }
    }

    // ---- 3. people through each other
    for (let i = 0; i < on.length; i++)
      for (let j = i + 1; j < on.length; j++) {
        const A = body.get(on[i].actor)!, B = body.get(on[j].actor)!;
        for (const a of A)
          for (const b of B) {
            if (!a.box.intersectsBox(b.box)) continue;
            const r = depthOf(a, b);
            if (r.d > QA_TOL.depth) add('contact', a.name, b.name, r.d, r.p, facing.get(on[i].actor));
          }
      }

    // ---- 4. held props: touching their hand
    for (const [name, h] of heldBy) {
      const ss = propSolids.get(name);
      if (!ss) continue;
      const parts = body.get(h.who)!;
      const sides: ('L' | 'R')[] = name === 'box' ? ['L', 'R'] : [h.side];
      for (const s of sides) {
        const hand = parts.filter((x) => x.tag === 'hand' && x.side === s);
        let best = { g: 1e9, p: V() };
        for (const S of ss) {
          const r = gapOf(hand, S);
          if (r.g < best.g) best = r;
        }
        if (best.g > QA_TOL.float) add('held-float', `${name} (held)`, `${h.who}.hand${s}`, best.g, best.p, facing.get(h.who));
      }
    }

    // ---- 4b. props at rest: through each other or into the set (a mug in the laptop, a glass in the box)
    {
      const resting = [...propSolids].filter(([n]) => !heldBy.has(n));
      for (let i = 0; i < resting.length; i++) {
        const [na, A] = resting[i];
        for (let j = i + 1; j < resting.length; j++) {
          const [nb, B] = resting[j];
          let worst = { d: -1, p: V() };
          for (const a of A) for (const b of B) if (a.box.intersectsBox(b.box)) {
            const r = depthOf(a, b);
            if (r.d > worst.d) worst = r;
          }
          if (worst.d > QA_TOL.depth) add('prop-overlap', na, nb, worst.d, worst.p, undefined, 'two props at rest through each other');
        }
        for (const a of A)
          for (const S of SET) {
            if (S.tag === 'table' && S.name === 'table top') continue;
            if (!a.box.intersectsBox(S.box)) continue;
            const r = depthOf(a, S);
            if (r.d > QA_TOL.depth) add('prop-overlap', na, S.name, r.d, r.p, undefined, 'a prop at rest inside the set');
          }
      }
    }

    // ---- 4c. props let go of away from the hand, or moving at rest with no hand on them
    const propsNow: Record<string, { p: THREE.Vector3; q: THREE.Quaternion; held: { who: string; side: 'L' | 'R' } | null }> = {};
    for (const [name, ss] of propSolids) {
      const p = V().setFromMatrixPosition(host.pr.props[name].obj.matrixWorld);
      const q = qWorld(host.pr.props[name].obj);
      const h = heldBy.get(name);
      propsNow[name] = { p, q, held: h ? { who: h.who, side: h.side } : null };
      const pv = prev?.props?.[name];
      if (!pv || !prev || t - prev.t > 0.5) continue;
      if (pv.held && !h) {
        letGo.set(name, { t, who: pv.held.who, side: pv.held.side });
        const parts = body.get(pv.held.who);
        if (!parts) continue;
        const hand = parts.filter((x) => x.tag === 'hand' && (name === 'box' || x.side === pv.held!.side));
        let best = { g: 1e9, p: V() };
        for (const S of ss) {
          const r = gapOf(hand, S);
          if (r.g < best.g) best = r;
        }
        if (best.g > QA_TOL.release) add('drop-jump', name, `${pv.held.who}.hand${pv.held.side}`, best.g, best.p, facing.get(pv.held.who), `let go ${(best.g * 100).toFixed(0)} cm from the hand (the set lays it out of the hand's reach)`);
      } else if (!pv.held && !h) {
        const d = p.distanceTo(pv.p);
        const turn = q.angleTo(pv.q);
        if (d > QA_TOL.jump) add('prop-jump', name, 'resting', d, p, undefined, `moved ${(d * 100).toFixed(0)} cm with no hand on it`);
        else if (turn > QA_TOL.flip) add('prop-jump', name, 'resting', turn, p, undefined, `turned ${((turn * 180) / Math.PI).toFixed(0)}° with no hand on it`);
      } else if (!pv.held && h) {
        const d = p.distanceTo(pv.p);
        if (d > QA_TOL.pick) add('pick-jump', name, `${h.who}.hand${h.side}`, d, pv.p, facing.get(h.who), `taken up ${(d * 100).toFixed(0)} cm from where it rested (the reach fell short)`);
      }
    }

    // ---- 4d. the shot on screen
    // (an insert is a macro close on its prop: the near geometry is the point of it; the overture and the curtain call
    // fly their own camera through the window by design)
    const sf = f as StageFrame | undefined;
    const exterior = sf?.scene?.meta?.set === 'city' || sf?.scene?.meta?.set === 'city-dawn';
    if (!api.cam && sf?.shot?.kind !== 'insert' && !exterior) {
      shotChecks(t, add, body, [...CAM_SET, ...live, ...[...propSolids.values()].flat()], propSolids, heldBy, f as StageFrame | undefined);
      faceChecks(add, on, body, propSolids, heldBy);
      twinChecks(add, on, seatedIn);
      frameChecks(add, on, f as StageFrame | undefined);
    }

    // ---- 5. containers upright
    for (const name of CONTAINERS) {
      const rig = host.pr.props[name];
      if (!rig || !shown(rig.obj)) continue;
      const up = V(0, 1, 0).applyQuaternion(qWorld(rig.obj));
      const tilt = Math.acos(Math.max(-1, Math.min(1, up.y)));
      const p = V().setFromMatrixPosition(rig.obj.matrixWorld);
      const h = heldBy.get(name);
      if (!h) {
        if (tilt > QA_TOL.tiltResting) add('tilt', name, 'resting', tilt, p, undefined, up.y < 0 ? 'upside down' : 'not upright on its surface');
        continue;
      }
      // a held drink may tip toward a mouth
      let nearMouth = false;
      for (const c of on) {
        const hd = body.get(c.actor)!.find((x) => x.tag === 'head');
        if (hd && hd.box.getCenter(V()).distanceTo(p) < 0.22) nearMouth = true;
      }
      if (up.y < 0 || (tilt > QA_TOL.tiltHeld && !nearMouth) || tilt > 1.35) add('tilt', name, `held by ${h.who}`, tilt, p, facing.get(h.who), up.y < 0 ? 'upside down' : 'tipped away from any mouth');
    }

    // ---- 6. openings: worked by a hand, nobody in the swing, nobody through a shut door
    for (const o of [...OPENING_NAMES, 'lamp' as const]) {
      const pc = state?.props[o];
      if (pc && pc.since > -1e8 && pc.since <= t + 1e-6 && !seenSince.has(`${o}@${pc.since}`)) {
        seenSince.add(`${o}@${pc.since}`);
        pendingSince.push({ o, since: pc.since, by: pc.by });
      }
    }
    for (const o of OPENING_NAMES) {
      const was = prev?.open[o];
      const now = openNow[o];
      if (was === undefined || Math.abs(now - was) < 0.002) continue;
      const spec = OPENINGS[o];
      const obj = openObj[o];
      // a hand on a handle (either face of the front door)
      const hw: THREE.Vector3[] = Object.values(spec.handles).map((h) => V(...h!.pos).applyMatrix4(obj.matrixWorld));
      let dmin = 1e9;
      let who = '';
      for (const c of on)
        for (const hs of body.get(c.actor)!.filter((x) => x.tag === 'hand'))
          for (const p of hw) {
            const d = Math.max(0, hs.sd(p));
            if (d < dmin) {
              dmin = d;
              who = c.actor;
            }
          }
      // where in the move this is: early (it must be worked) or late (it may carry on alone)
      const ps = state?.props[o];
      const by = ps?.by;
      const prevOpen = valueOpen(o, ps?.prev);
      const into = Math.abs(now - prevOpen);
      const span = Math.max(0.05, Math.abs(valueOpen(o, ps?.value) - prevOpen));
      const early = into / span <= QA_TOL.operated;
      // a door on a closer and the freezer on its seal shut from a PUSH: any hand, forearm, hip or body on the leaf
      const push = spec.shut === 'push' && now < was;
      const leaf = live.find((x) => x.owner === o && x.tag === 'leaf');
      let pmin = 1e9;
      let pwho = '';
      if (push && leaf)
        for (const c of on)
          for (const B of body.get(c.actor)!) {
            if (!['hand', 'fore', 'torso', 'thigh'].includes(B.tag)) continue;
            const g = gapOf([B], leaf).g;
            if (g < pmin) {
              pmin = g;
              pwho = c.actor;
            }
          }
      // (whether it was worked is judged at its `since`: see scan)
      // the leaf swept between the samples: anyone in its path (the operator's handle hand excepted)
      const [a, b] = spec.leaf;
      const angles = [0.25, 0.5, 0.75, 1].map((k) => spec.sign * spec.openAngle * (was + (now - was) * k));
      for (const ang of angles) {
        const m = new THREE.Matrix4().compose(V(...spec.pivot), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ang), V(1, 1, 1));
        const L = boxSolid(o, o, 'leaf', m.multiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)), V((b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2));
        for (const c of on)
          for (const B of body.get(c.actor)!) {
            if (!B.box.intersectsBox(L.box)) continue;
            if (B.tag === 'hand' && (c.actor === by || c.actor === who)) continue;
            // the push that shuts it touches it: the pusher is in contact for the first stretch
            if (push && early && (c.actor === by || c.actor === pwho)) continue;
            const r = depthOf(B, L);
            if (r.d > QA_TOL.depth) add('swing-hit', `${o} (moving)`, B.name, r.d, r.p, facing.get(c.actor));
          }
      }
    }
    {
      const door = openNow.door;
      if (door < QA_TOL.pass)
        for (const c of on) {
          // the torso's centre in the doorway's depth (the wall's thickness, a step either side)
          const pel = body.get(c.actor)!.find((x) => x.name.endsWith('.pelvis'));
          if (!pel) continue;
          const p = pel.box.getCenter(V());
          if (p.x > ROOM.right - 0.12 && p.x < ROOM.right + 0.24 && p.z > DOOR.z0 && p.z < DOOR.z1) add('doorway-closed', c.actor, 'door', QA_TOL.pass - door, p, undefined, `passing the front door while it is ${(door * 100).toFixed(0)}% open`);
        }
    }

    // ---- 7. feet
    const feetNow: Record<string, { y: number; c: THREE.Vector3 }> = {};
    for (const c of on) {
      const floor = c.root.parent ? V().setFromMatrixPosition(c.root.parent.matrixWorld).y : 0;
      const st = actorState(c.actor);
      const soles: { s: 'L' | 'R'; y: number; c: THREE.Vector3 }[] = [];
      for (const s of ['L', 'R'] as const) {
        const so = soleOf(c, s);
        if (!so) continue;
        const y = so.y - floor;
        // planted: the whole sole flat on the floor (a heel or toe lifted in a step is not)
        const hi = so.hi - floor;
        soles.push({ s, y, c: so.c });
        feetNow[`${c.actor}.${s}`] = { y: hi, c: so.c };
        if (y < -QA_TOL.sink) add('foot-sink', `${c.actor}.foot${s}`, 'floor', -y, so.c, facing.get(c.actor));
        const pv = prev?.feet[`${c.actor}.${s}`];
        if (pv && prev && hi < QA_TOL.planted && pv.y < QA_TOL.planted) {
          const dt = Math.max(1e-3, t - prev.t);
          const dxz = Math.hypot(so.c.x - pv.c.x, so.c.z - pv.c.z);
          if (dxz > QA_TOL.slideMin && dxz / dt > QA_TOL.slide && dt < 0.5) add('foot-slide', `${c.actor}.foot${s}`, 'floor', dxz / dt, so.c, facing.get(c.actor), `${(dxz * 100).toFixed(1)} cm in ${(dt * 1000).toFixed(0)} ms while planted`);
        }
      }
      const standing = st && st.posture === 'stand' && st.postureU >= 1;
      if (standing && soles.length === 2 && Math.min(soles[0].y, soles[1].y) > QA_TOL.float_) {
        const lo = soles[0].y < soles[1].y ? soles[0] : soles[1];
        add('foot-float', `${c.actor}.foot${lo.s}`, 'floor', lo.y, lo.c, facing.get(c.actor), 'standing with both feet off the floor');
      }
    }
    prev = { t, feet: feetNow, open: openNow, props: propsNow };
    return recs;
  }
}
