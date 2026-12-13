import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { BIRD_STAR, COMPASS_TINT, steerPath, arcPath, type MindInstrument } from '../../../heroes/cn-compass.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import type { ChorusTimes } from './ch-time.ts';
import { HOME, type World } from './ch-set.ts';
import type { DrawnNest, Habitat } from './ch-light.ts';
import { CN } from '../palette.ts';

/**
 * CHORUS SHOTS (builder C): every shot's staging, light and camera, for the
 * three choruses (T.v: 0 = ch1, 1 = ch2, 2 = ch3). chorus.ts picks the shot;
 * this file poses it as a pure function of time. All the tuning lives in the
 * constants below (cameras per aspect, stage layouts, lever schedule).
 *
 *   STEER   the hero instrument (ch1 alien, ch2 alien + a sky of minds, ch3 the grown mind in blue light)
 *   NEEDLE  over the glass (ch1 alien, ch2 the birds' warm instrument, ch3 the grown mind)
 *   NAME    the pen draws our correct nest (ch1 one mind, ch2 three minds; ch3: our world, the human constellation)
 *   SWEEP   swept aside / never built; its own structure (ch3: the human constellation is left unbuilt)
 *   ARROWS  same SMART, different WANTS (ch2: the birds' flock vs a fan of minds; ch3: the blue trail round YOUR NEST)
 *   HERE    back to the birds' hill (ch3: from the birds' own instrument, needle still on their eleven)
 */

export type Shot = 'steer' | 'needle' | 'name' | 'sweep' | 'arrows' | 'here';
export interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
export const CUT_LEAD = 0.08;
/** STEER: the lever's level before "Smart", and where it gets to by "steer" (ch3: all the way) */
const SMART_IDLE = 0.06;
const SMART_STEER = 0.62;
/** NEEDLE: the lever clicks up a notch on "not", "where", "steer" (levels after each click) */
const NEEDLE_STEPS = [0.78, 0.9, 1.0];
/** the hero's heading (world direction its needle points and its trail flies): right and away */
const HEAD = new THREE.Vector3(0.86, 0, -0.5).normalize();
/** the trail: length range (m), the arc that lifts it into the sky (per aspect) */
const TRAIL_LEN = [0.15, 40];
/** how the trail's length grows with SMART (a power: short and wandering at first, then away) */
const TRAIL_CURVE = 2.2;
const TRAIL_ARC = { land: 0.75, port: 1.7 };
/** the trail's climb as it leaves the instrument (added to the heading's up component, per aspect) */
const TRAIL_RISE = { land: 0.1, port: 0.75 };
/** the trail leaves from just above the dome, this far along the needle and up (instrument units) */
const TRAIL_FROM = { along: 0.42, up: 0.2, tip: 0.05 };
/** ch3: the grown mind's trail is longer and hotter */
const GROWN_TRAIL = { len: 120, bright: 1.8, width: 1.4 };
/** STEER camera [start pos, end pos, target] per aspect */
const STEER_CAM = {
  land: [new THREE.Vector3(1.32, 1.25, 2.32), new THREE.Vector3(1.16, 1.17, 2.04), new THREE.Vector3(0.42, 0.58, -0.2)],
  port: [new THREE.Vector3(1.38, 1.2, 2.75), new THREE.Vector3(1.22, 1.12, 2.42), new THREE.Vector3(0.1, 0.66, -0.05)],
};
/** ch2 STEER: the sky of minds behind the hero (count, depth range m, spread m) */
const MINDS = { n: 18, near: 5, far: 22, spread: 14, trail: 40 };
/**
 * The sky shots are laid out in a STAGE frame: f = the look direction (chosen to face the dark
 * sky beside the Milky Way's pole), r = screen right, u = up; positions are [r, u, f] from the
 * hero instrument at the origin.
 */
const NAME_F = new THREE.Vector3(0.92, 0, 0.38).normalize();
const ARROWS_F = new THREE.Vector3(-0.92, 0, -0.3).normalize();
/**
 * NAME / SWEEP per aspect, in stage coordinates [right, up, forward] from the hero instrument:
 * nest = the drawn nest's centre and radius; hab = its own structure's centre and radius;
 * cam = [NAME pos, NAME target, SWEEP pos, SWEEP target] (the instrument stays whole in frame)
 */
const NAME_STAGE = {
  land: { nest: [-1.45, 1.55, 1.9], nestR: 0.78, hab: [1.6, 1.7, 3.0], habR: 0.95, cam: [[0.5, 0.95, -3.6], [-0.8, 0.72, 1.0], [0.7, 1.0, -4.4], [0.05, 0.88, 1.2]], fov: 40 },
  port: { nest: [-0.25, 2.75, 1.6], nestR: 0.8, hab: [0.35, 4.4, 2.6], habR: 0.85, cam: [[0.35, 1.2, -4.7], [-0.15, 1.65, 1.0], [0.4, 1.4, -5.6], [0.0, 2.35, 1.2]], fov: 52 },
};
/** SWEEP: the ease back to take in the structure runs from this long before "never" to this long after "build"
 *  (it was 0.1 / 0.6: 60 px/frame in 9:16) */
const SWEEP_EASE = [0.3, 1.3];
/** NAME: how far the drawn nest tips toward the camera so we see into the bowl (rad) */
const NEST_TILT = 0.55;
/** SWEEP: how the structure is turned (tilt so the ring reads as an ellipse, then a 3/4 yaw) */
const HAB_TILT = -0.95;
const HAB_YAW = 0.35;
/** NAME timing: the pen circles the bowl from "They" (+PEN_LEAD) to "name", lays 11 stones from "name" to just before "correct" */
const STONES_END = -0.06;
/**
 * ch2 NAME / SWEEP: two more minds far off, placed by where they sit in the NAME frame
 * (NDC x, y of the nest; its distance from the camera, m) so they never cross the hero's
 * drawing in either aspect (hx, hy: where its own structure sits in the SWEEP frame's end).
 */
const MORE_MINDS = {
  land: [
    { x: 0.7, y: 0.42, d: 15, hx: -0.6, hy: 0.3 },
    { x: -0.74, y: 0.62, d: 19, hx: 0.8, hy: 0.62 },
  ],
  port: [
    { x: 0.6, y: 0.84, d: 16, hx: -0.62, hy: 0.04 },
    { x: -0.6, y: 0.84, d: 19, hx: 0.6, hy: 0.86 },
  ],
};
/** ch2: the extra minds' instruments sit this far below their nests (NDC) */
const MORE_INST_DY = 0.17;
/** NAME / SWEEP: the hero's turn from facing the camera (rad) */
const HERO_TURN = 0.55;
const MORE_NEST_R = 0.85;
/** SWEEP: the nest breaks apart over this long (s) from "never"; the structure turns at this rate (rad/s) */
const BREAK_DUR = 0.9;
const HAB_SPIN = 0.45;
const MORE_HAB_R = 0.95;
/** ch2: the extra minds start drawing this much later each (s) */
const PEN_STAGGER = 0.12;
/** NAME: the pen starts drawing this long after the line's first word (s) */
const PEN_LEAD = 0.12;
/** NAME: each stone's pen time is split: outline (this share), then the hop to the next */
const STONE_DRAW = 0.8;
/** ch3 NAME: the human constellation's width (world) per aspect */
const CITY_SIZE = { land: 4.4, port: 3.1 };
/** ch3 NAME: each part of the constellation forms in this long from its word (s): ground "It", family "know", kite "world", heart, home "call" */
const CITY_PART = 0.5;
/** ch3 SWEEP (portrait): its own blue pattern, up and right of the constellation (stage [r, u, f]) */
const GROWN_PATTERN_P = [1.3, 7.6, 8.6];
/** ARROWS: the two instruments' half-gap; per aspect: launch point, OUR NEST, the other's structure, climb, bow, camera */
const PAIR_GAP = 0.62;
const ARROWS_STAGE = {
  land: { from: [0, 1.2, 0.25], our: [-5.2, 4.7, 9.5], other: [5.4, 4.3, 9.5], ringS: 1.25, climb: 1.7, bow: 1.4, cam: [[0, 0.95, -4.7], [0, 0.98, -4.3], [0, 2.55, 6]] },
  port: { from: [0, 1.2, 0.25], our: [-2.5, 8.2, 9.5], other: [2.6, 5.4, 9.5], ringS: 1.05, climb: 2.2, bow: 0.9, cam: [[0, 1.1, -5.8], [0, 1.15, -5.3], [0, 3.4, 6]] },
};
/** ARROWS: the close start on the two throttles [pos, target] per aspect, and the pull-back's timing round the launch (s before, s after) */
const ARROWS_NEAR = { land: [[0.15, 1.25, -2.5], [0.15, 0.6, 0]], port: [[0.1, 1.45, -3.3], [0.1, 0.62, 0]] };
/**
 * ARROWS (ch1, ch2), 9:16: BOTH instruments whole from the cut (mv9-06 round 9, critic 1). The close start
 * (ARROWS_NEAR.port: 3.3 m back at 46 degrees, a frame 1.6 m wide) cut each instrument by a side of the frame until the
 * pull-back had opened (90.4-92.0, 156.1-158.0): the left one lost its left half, the right one its throttle, and the
 * middle was empty sky. The pair is about 2.35 m wide (the right one's throttle quadrant included), so the start is
 * `near` [pos, target] (stage [r, u, f]): 4.5 m back and centred on the pair with the landing's own lens (`fov`, no
 * zoom), a frame 2.8 m wide that the pair fills to about a twelfth of the width from each side; the move on "aiming" is
 * the same pull-back (to 5.8 m), shorter, and a tilt up with the arrows. Both destinations (our star, its rings) are in
 * the sky from the first frame.
 * ?cnarrwhole=0 = before
 */
const ARROWS_WHOLE_P = { on: 1, near: [[0.14, 1.35, -4.5], [0.14, 0.9, 0]], fov: 58 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnarrwhole') : null;
  if (q !== null) ARROWS_WHOLE_P.on = Number(q);
}
/** ARROWS: the pull back into the sky starts this long before the launch and lands this long after it (one
 *  eased move; it was [0.15, 0.95], 71 px/frame and a whip in 9:16; now under ~45) */
export const ARROWS_PULL = [0.35, 2.6];
/** ARROWS (ch1, ch2), 16:9: where the pull-back lands [pos from, pos to, target] (stage [r, u, f]). It landed on ch3's
 *  framing (ARROWS_STAGE.land.cam: [0, 0.95, -4.7] … target [0, 2.55, 6]), which cut the two instruments in half at the
 *  frame's bottom edge, under the lyric; now it lands further back and tilts up less: both instruments whole in the
 *  lower third, the climb and the fork above them, the two destinations in the upper third (as 9:16 has it) */
const ARROWS_END_L = [[0, 1.05, -6.2], [0, 1.08, -5.9], [0, 1.45, 6]];
/** ARROWS (ch1, ch2): the landing's aim is lowered by this much (m, stage up) per aspect, so the two instruments stand
 *  higher in the frame and "They were never aiming here" (chorus.ts ARROWS_LYRIC) sits on the clear sky under their
 *  bases, the hand-off's two-line stack too. It lay over the bases' tops (9:16 its plinths, 16:9 as it rose for the
 *  next line). The pull-back eases into the new aim (same timing); ch3 (poseArrowsGrown) is unchanged.
 *  Look-dev: `?cnarrlift=l=…;p=…` (`l=0;p=0` = before) */
const ARROWS_LIFT: Record<string, number> = { l: 0.5, p: 1.75 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnarrlift') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in ARROWS_LIFT) ARROWS_LIFT[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** ARROWS: past the fork each arrow takes its destination's colour (ours the ember, theirs a cold white), over `over`
 *  of the draw past the fork, `k` of the way; before the fork both are the same white (same SMART) */
const ARROWS_TINT = { our: CN.ember, other: '#C9DAFF', k: 0.75, over: 0.35 };
/** ARROWS (ch1, ch2): the launch lights the two instruments' brass. A point light (W.launch, the arrows' white) rides
 *  the shared head from the launch point between them: it comes up over `rise` s from the launch, fades out between
 *  `fade` [from, to] s after it, and its own falloff (reach `dist` m) dims it as the head climbs away. `k` its peak.
 *  Look-dev: `?cnlaunch=k=…;dist=…` */
const ARROWS_LAUNCH = { k: 3, dist: 3, rise: 0.12, fade: [0.5, 1.8] };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnlaunch') : null;
  if (q) for (const kv of q.split(';')) (ARROWS_LAUNCH as Record<string, unknown>)[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** ARROWS (ch1, ch2): the Milky Way rises behind the climb (it was a plain star field). The sky's band is turned for this
 *  shot only (hideAll puts it back): its bright middle sits `a` right and `b` up of the landing frame's centre (in units
 *  of its forward), the band running through it at `tilt` rad from the frame's vertical toward the right; `milky` its
 *  strength (the choruses' sky has 0.9). Look-dev: `?cnarrband=a=…;b=…;tilt=…;milky=…` (`on=0` = before) */
export const ARROWS_BAND: Record<string, number> = { a: 0.45, b: -0.12, tilt: 0.95, milky: 0.65, on: 1 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnarrband') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in ARROWS_BAND) ARROWS_BAND[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** NAME / SWEEP (ch1, ch2): the Milky Way lies low behind the instrument (it was a plain star sky, the small instrument
 *  centred in it; critic-l w2 #4). As ARROWS_BAND, placed once by SWEEP's resting frame (so the sky never turns with the
 *  camera, the same in NAME and SWEEP): its bright middle `a` right and `b` up of that frame's centre, running at `tilt`
 *  rad from the vertical toward the right (near level: low, under NAME's light-drawn nest), `milky` its strength. ch3
 *  (the city) keeps the plain sky. Look-dev `?cnnameband=a=…;b=…;tilt=…;milky=…` (`on=0` = before) */
export const NAME_BAND: Record<string, number> = { a: 0.1, b: -0.42, tilt: 1.35, milky: 0.55, on: 1 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnnameband') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in NAME_BAND) NAME_BAND[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/** ch2 ARROWS: the birds' flock (warm arrows that fly together) and the fan of other minds */
const FLOCK_ARROWS = 6;
const FAN_ARROWS = 8;
/** ch3 ARROWS per aspect: YOUR NEST (the city, centre and width) and the grown trail's sweep across the whole sky */
/** ch3 ARROWS: the grown mind's instrument per aspect: `l`/`p` stage right (m), `fl`/`fp` stage forward (m), `yl`/`yp`
 *  its turn (rad, from facing the camera); its trail's launch (CITY_ARROWS sweep[0], and half as much sweep[1]) moves
 *  with it, and 16:9 focuses on it. 16:9: at PAIR_GAP * 0.9 it stood bottom centre-right, cut by the frame's bottom,
 *  and "It's not aiming where you're aiming" / "It was never aiming here" ran across its glass globe (217.2-222.98);
 *  now it stands whole in the bottom-right corner, a metre further back, turned to show its SMART gauge, ~40 px clear
 *  of the centred lyric and inside the frame's right edge through the slow push. 9:16 unchanged (its lyric sits under
 *  the base). Look-dev: `?cngrownx=l=…;fl=…;yl=…` (`l=0.558;fl=0;yl=-0.3` = before) */
const GROWN_ARROWS_R: Record<string, number> = { l: 2.6, p: PAIR_GAP * 0.9, yl: -0.65, yp: -0.3, fl: 1, fp: 0 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cngrownx') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in GROWN_ARROWS_R) GROWN_ARROWS_R[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
const CITY_ARROWS = {
  land: { city: [-1.9, 3.9, 8.5], w: 5.6, sweep: [[1.2, 0.9, 0.2], [2.4, 3.0, 3.5], [3.6, 7.8, 8.0], [-1.0, 9.2, 11.5], [-9.0, 7.0, 13.0], [-16, 4.0, 14]] },
  port: { city: [-0.3, 5.4, 8.5], w: 3.8, sweep: [[1.0, 0.9, 0.2], [2.0, 3.2, 3.5], [2.6, 9.6, 8.0], [-0.6, 11.4, 11.5], [-5.0, 13.0, 13.0], [-9, 14.0, 14]] },
};
/** HERE: the pull-back's length (s), camera [pos from, pos to, target from, target to], height above the grass [from, to].
 *  Sweep 7 r11: it ends closer (16:9 z 4.3 -> 2.9, 9:16 4.0 -> 3.2) and level, so the two birds and their nest read at
 *  phone size above the lyric (16:9 ~110 px tall at 1080, was ~70); the comets and the sky stay above them */
export const HERE_PULL = 3.4;
const HERE_CAM = {
  land: [new THREE.Vector3(0.95, 0.3, 1.7), new THREE.Vector3(0.7, 0, 2.9), new THREE.Vector3(0.3, 0.16, 0.15), new THREE.Vector3(0.3, 0.44, 0)],
  port: [new THREE.Vector3(0.5, 0.36, 2.25), new THREE.Vector3(0.58, 0, 3.2), new THREE.Vector3(0.36, 0.2, 0.15), new THREE.Vector3(0.3, 0.79, 0)],
};
/** HERE: the camera's height above the ground [start, end] (m): low, so the birds' heads meet the hills (it was [0.32, 0.4]) */
const HERE_CLEAR = [0.32, 0.32];
/** look-dev for the pull-back's end: `?cnhereend=lx=…;lz=…;ly=…;px=…;pz=…;py=…;h=…` (l = 16:9, p = 9:16: the
 *  camera's end x, z and the end target's height y; h the end height above the grass, HERE_CLEAR[1]) */
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnhereend') : null;
  if (q)
    for (const kv of q.split(';')) {
      const [key, val] = kv.split('=');
      const n = Number(val);
      if (key === 'h') HERE_CLEAR[1] = n;
      const A = key[0] === 'p' ? HERE_CAM.port : HERE_CAM.land;
      if (key[1] === 'x') A[1].x = n;
      else if (key[1] === 'z') A[1].z = n;
      else if (key[1] === 'y') A[3].y = n;
    }
}
/** HERE: the grass height multiplier on the hill (short, so the two birds read above it) */
export const HERE_GRASS = 0.4;
/** HERE: where the two birds stand by their nest (offsets from it), their turn (three-quarter profiles, facing each other over it), size, and where each looks (above the other's feet: at each other, a little up) */
const HERE_BIRDS = { him: new THREE.Vector3(-0.3, 0, 0.05), her: new THREE.Vector3(0.3, 0, 0.08), himYaw: 1.25, herYaw: -1.2, scale: 1.3, look: new THREE.Vector3(0, 0.3, 0) };
/** HERE: the comets: azimuth spread (rad), elevation range (rad; portrait reaches higher; 16:9's top 0.42 -> 0.34 with the level end, so none is cut by the frame's top), length (m), speed, start, tail */
const HERE_SKY = { az: 0.42, elMin: 0.16, elMax: 0.34, elMaxP: 0.78, len: 220, speed: 0.06, start: 0.3, tail: 0.32 };
/** HERE: other minds' trails in the sky (ch1, ch2, ch3) */
const HERE_TRAILS = [6, 11, 0];
/** HERE: the nest's glow (the warmest point in frame): core and halo size (px at 1080) and strength [close, far], and its warm light on the birds */
const HERE_GLOW = { core: [16, 26], coreK: [0.9, 2.2], halo: [90, 70], haloK: [0.25, 0.45], light: 0.12 };
/** the GlowPoints slot used for the nest's halo (slots 1.. are the comets) */
const HALO_SLOT = 40;
/** ch3 HERE: the birds' instrument on a stone by their nest (world offset from the nest, its size) and the macro start.
 *  It stands clear in front of him (it used to stand against his breast: its dial read as pushed into him; then its
 *  SMART quadrant stood in his tail and feet in frame, 223.3-225.2: it moved 9 cm further left, the macro with it) */
const BIRDS_INST = { at: new THREE.Vector3(-0.65, 0.0, 0.42), size: 0.3 };
/** ch3 HERE: how far the macro camera follows the instrument's move from its old spot (the framing is kept) */
const BIRDS_INST_SHIFT = new THREE.Vector3(-0.23, 0, 0.1);
/** ch3 HERE: the crane's height above the grass [start, end] (m) and the extra tilt up to the sky (m at the target) */
const HERE3_CLEAR = [0.9, 0.4];
/** ch3 HERE: where the crane ends against ch1/ch2's HERE_CAM end (m, camera and target alike), per aspect: 9:16 sits a
 *  little left and back so the instrument by his side stays whole in frame (r11's closer end cut it at the left edge) */
const HERE3_END = { land: new THREE.Vector3(0, 0, 0), port: new THREE.Vector3(-0.15, 0, 0.3) };
/** ch3 HERE: the crane's path through its middle, per aspect (m, added to ch1/ch2's HERE_CAM start, so it fades out
 *  with the crane and the end frame is kept): `pos` moves the camera, `aim` its target. Sweep 7 r12, 9:16: the crane
 *  swung right too early, so at ~224.5-225.8 the instrument was cut at the left edge while she stood at the right one
 *  (the narrow frame could not hold both yet). Now it rises back and a little left first (pos x -0.6, z +0.9) and its
 *  aim stays left and low (aim x -0.45, y -0.1): the instrument stays whole at the left all the way (>= 70 px in), the
 *  nest and the pair come in from the right as the frame opens (she is whole from ~226.0), the moon stays out past the
 *  left edge (aiming left instead of moving left brought it through the HUD title), one rightward pan with no reversal,
 *  peak 30.5 -> ~23 px/frame */
const HERE3_MID = {
  land: { pos: new THREE.Vector3(0, 0, 0), aim: new THREE.Vector3(0, 0, 0) },
  port: { pos: new THREE.Vector3(-0.6, 0, 0.9), aim: new THREE.Vector3(-0.45, -0.1, 0) },
};
/** look-dev for the crane's middle: `?cnhere3mid=px=…;py=…;pz=…;ax=…;ay=…;az=…` (9:16; `l…` the same for 16:9) */
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnhere3mid') : null;
  if (q)
    for (const kv of q.split(';')) {
      const [key, val] = kv.split('=');
      const lp = key.length === 3 ? key[0] : 'p';
      const M = lp === 'l' ? HERE3_MID.land : HERE3_MID.port;
      const v = key.at(-2) === 'a' ? M.aim : M.pos;
      const c = key.at(-1) as 'x' | 'y' | 'z';
      if (c === 'x' || c === 'y' || c === 'z') v[c] = Number(val);
    }
}
/** ch3 HERE: the hand-over from the macro to the crane (s after the shot starts): one slow blend (it was 0.6-1.6,
 *  65 px/frame with a kink; then 0.4-2.2, 58 px/frame in 9:16; round 3: 0.3-3.6, one calm move) */
const HERE3_HANDOFF = [0.3, 3.6];
const HERE3_TILT = 0;
/** ch3 HERE: the crane up and back starts this long after the shot starts and lasts this long (s; ch1/ch2 use
 *  HERE_PULL from the shot's start). Round 3: 0.9 + 3.4 -> 0.6 + 4.6, so it rests ~0.8 s before the cut */
const HERE3_PULL = { start: 0.6, len: 4.6 };
/** ch3 HERE: the macro's push in on the instrument over its first 0.9 s (1 = holds still). It was 0.92: the lens
 *  pushed in, then reversed into the pull-back (a fidget and a kink at 223.5) */
const HERE3_MACRO_PUSH = 1;
/** when a HERE shot's pull-back ends (s after the shot starts): the short shutter covers it (chorus.ts) */
export function herePullEnd(v: number) {
  return v === 2 ? HERE3_PULL.start + HERE3_PULL.len : HERE_PULL;
}
const HERE3_CAM = {
  land: [new THREE.Vector3(-0.1, 0.42, 0.95), new THREE.Vector3(-0.36, 0.17, 0.32)],
  port: [new THREE.Vector3(-0.15, 0.52, 1.15), new THREE.Vector3(-0.36, 0.2, 0.32)],
};
/** ch3 HERE: the grown trail across the whole sky over the hill: azimuth half-span (rad), distance (m), elevation [ends, peak] (rad) per aspect
 *  (16:9 [0.12, 0.27] -> [0.08, 0.2] with r11's level end: it ran through the HUD at the frame's top) */
const SKY_SWEEP = { az: 1.25, d: 260, land: [0.08, 0.2], port: [0.2, 0.38] };

// ---------------------------------------------------------------- the levers over time
/** the hero's SMART level at t (STEER pushes it up; NEEDLE clicks it up in notches; ch3 goes straight to max) */
export function smartAt(T: ChorusTimes, t: number) {
  const top = T.v === 2 ? 1 : SMART_STEER;
  if (t < T.smart) return SMART_IDLE;
  if (t < T.L[1] - CUT_LEAD) {
    const u = seg(t, T.smart, T.steer + 0.12);
    return Math.min(1, lerp(SMART_IDLE, top, easeInOutCubic(u)) + 0.03 * hit(t, T.steer + 0.12, 0.08) * Math.sin((t - T.steer - 0.12) * 40));
  }
  if (T.v === 2) return 1;
  let s = SMART_STEER;
  const at = [T.not2, T.where2, T.steer2];
  for (let k = 0; k < at.length; k++) {
    if (t < at[k]) break;
    const from = s;
    const u = clamp01((t - at[k]) / 0.16);
    s = from + (NEEDLE_STEPS[k] - from) * Math.min(1.04, easeOutBack(u, 2.2));
  }
  return Math.min(1, s);
}
/** the camera's shake on a lever click and on ch2's drum kicks (m): 0, the cameras hold still (the user's
 *  2026-10-22 verdict: no handheld wobble; the click's one-frame shakes read as pops) */
const CAM_KICK = 0;
const CAM_DRUM = 0;
/** how hard a click hits the instrument (its pip flash and its 5 Hz shudder, which doubled the brass rings
 *  under the shutter at 1.0), and how much a click adds to the gimbal's rocking in NEEDLE */
const INST_KICK = 0.45;
const NEEDLE_SWAY_KICK = 0.3;
/** the hero's kick (lever clicks) at t */
export function kickAt(T: ChorusTimes, t: number) {
  return hit(t, T.steer + 0.12, 0.12) + hit(t, T.not2 + 0.12, 0.12) + hit(t, T.where2 + 0.12, 0.12) + hit(t, T.steer2 + 0.12, 0.12);
}
/** ch3's light-built instrument: a click lights its whole body, which fills the frame (+9% frame brightness in one
 *  frame, about 4 frames after its word: sweep 10 r3 critic #8). There the click rises over `rise` s from the word's
 *  onset and lands at `gain` of the brass's. `?cngrownkick=0` = as before */
const GROWN_KICK = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cngrownkick') === '0'), gain: 0.5, rise: 0.1, tau: 0.14 };
function softHit(t: number, at: number) {
  if (t < at) return 0;
  const u = (t - at) / GROWN_KICK.rise;
  return u < 1 ? u * u * (3 - 2 * u) : Math.exp(-(t - at - GROWN_KICK.rise) / GROWN_KICK.tau);
}
/** the kick for chorus `v` (ch3's grown instrument takes GROWN_KICK's soft one) */
function kickFor(T: ChorusTimes, t: number, v: number) {
  if (v !== 2 || !GROWN_KICK.on) return kickAt(T, t);
  return GROWN_KICK.gain * (softHit(t, T.steer) + softHit(t, T.not2) + softHit(t, T.where2) + softHit(t, T.steer2));
}

// ---------------------------------------------------------------- helpers
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** a stage frame: world point from [r, u, f] (f = look direction, r = screen right, u = up) */
function stage(F: THREE.Vector3) {
  const f = F.clone().normalize();
  const r = new THREE.Vector3().crossVectors(f, V3(0, 1, 0)).normalize();
  return (p: number[]) => V3(0, 0, 0).addScaledVector(r, p[0]).addScaledVector(V3(0, 1, 0), p[1]).addScaledVector(f, p[2]);
}
const SN = stage(NAME_F);
const SA = stage(ARROWS_F);

/** the hero of a shot: ch3 = the grown mind; ch2's NEEDLE = the birds'; otherwise an alien mind */
export function heroOf(W: World, v: number, shot: Shot): MindInstrument {
  if (v === 2) return W.grown;
  if (v === 1 && shot === 'needle') return W.birds;
  return W.alien;
}
export function tintOf(v: number, shot: Shot) {
  return v === 2 ? COMPASS_TINT.grown : v === 1 && shot === 'needle' ? COMPASS_TINT.birds : COMPASS_TINT.alien;
}

/** a mind's trail: from the bezel along the needle, lifted into a long sky-arc */
function poseTrail(tr: World['steer'], inst: MindInstrument | { dial: THREE.Vector3; dir: THREE.Vector3; s: number }, smart: number, seed: number, arc: number, color: THREE.ColorRepresentation, o: { len?: number; bright?: number; width?: number; defocus?: number; rise?: number } = {}) {
  const dir = ('dir' in inst ? inst.dir : inst.headingDir()).clone();
  dir.y += o.rise ?? 0;
  dir.normalize();
  const s = 'dir' in inst ? inst.s : inst.group.scale.x;
  const dial = 'dir' in inst ? inst.dial : inst.anchor('dial');
  // a hero's beam leaves its needle tip, just under the glass, and flies out along the heading
  const from = 'dir' in inst ? dial.clone().addScaledVector(dir, TRAIL_FROM.along * s).add(V3(0, TRAIL_FROM.up * s, 0)) : inst.anchor('needleTip').add(V3(0, TRAIL_FROM.tip * s, 0));
  // a weak engine gets a few hand-spans, wandering; a strong one flies a straight line to the horizon
  const len = lerp(TRAIL_LEN[0] * s, o.len ?? TRAIL_LEN[1], Math.pow(smart, TRAIL_CURVE));
  tr.setPoints(steerPath(from, dir, { length: len, straight: 0.1 + 0.9 * smart, seed, arc }));
  // the head flies out ahead as the engine strengthens; the start stays tethered to the instrument
  tr.update({ draw: clamp01(0.5 + 0.5 * smart), bright: (0.9 + 4.2 * smart) * (o.bright ?? 1), width: (4 + 13 * smart) * (o.width ?? 1), head: 0.6 + 0.8 * smart, color, fade: 0.05, taper: 0.6, defocus: o.defocus ?? 0.12 });
}

interface PenPlan {
  pts: THREE.Vector3[];
  marks: { t: number; len: number }[];
  total: number;
}
/** the pen: from the mind up to the bowl, once round the rim (the weave), then to each stone as it is laid */
function penPlan(nest: DrawnNest, from: THREE.Vector3, t0: number, tWeave: number, tStones: number, tEnd: number): PenPlan {
  const pts: THREE.Vector3[] = [from.clone()];
  const marks: { t: number; len: number }[] = [];
  const lenTo = () => {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += pts[i].distanceTo(pts[i - 1]);
    return s;
  };
  marks.push({ t: t0, len: 0 });
  const r0 = nest.rimWorld(0);
  pts.push(mix3(from, r0, 0.5).add(V3(0, 0.5, 0)), r0);
  marks.push({ t: tWeave, len: lenTo() });
  for (let k = 1; k <= 48; k++) pts.push(nest.rimWorld(k / 48));
  marks.push({ t: tStones, len: lenTo() });
  const dt = (tEnd - tStones) / 11;
  for (let i = 0; i < 11; i++) {
    pts.push(nest.stoneWorld(i));
    marks.push({ t: tStones + (i + 1) * dt, len: lenTo() });
  }
  return { pts, marks, total: lenTo() };
}
function penDraw(plan: PenPlan, t: number) {
  const m = plan.marks;
  if (t <= m[0].t) return 0;
  for (let i = 0; i + 1 < m.length; i++) {
    if (t < m[i + 1].t) return lerp(m[i].len, m[i + 1].len, (t - m[i].t) / (m[i + 1].t - m[i].t)) / plan.total;
  }
  return 1;
}

/** the default light rig: the moon key from the upper left, a cool rim behind, a warm kicker low right */
function rig(W: World, centre: THREE.Vector3, s = 1) {
  W.key.position.copy(centre).add(V3(-2.2 * s, 3.2 * s, 2.4 * s));
  W.key.target.position.copy(centre);
  W.key.intensity = 3.0;
  W.rim.position.copy(centre).add(V3(1.8 * s, 1.6 * s, -3 * s));
  W.rim.target.position.copy(centre);
  W.rim.intensity = 4.5;
  W.warm.position.copy(centre).add(V3(1.4 * s, 0.1 * s, 1.0 * s));
  W.warm.intensity = 1.1 * s * s;
  W.warm.distance = 0;
  W.fill.intensity = 0.22;
}
function place(m: MindInstrument, pos: THREE.Vector3, yaw = 0, s = 1) {
  m.group.visible = true;
  m.group.position.copy(pos);
  m.group.scale.setScalar(s);
  m.group.rotation.set(0, yaw, 0);
}

// ---------------------------------------------------------------- the shots
export function poseShot(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  const O = V3(0, 0, 0);
  switch (sp.shot) {
    case 'steer': {
      const H = heroOf(W, v, 'steer');
      place(H, O);
      const smart = smartAt(T, t);
      const kick = kickFor(T, t, v);
      H.update(t, { smart, wantsAt: V3(0, 0.5, 0).addScaledVector(HEAD, 100), sway: 0.25 + 0.6 * smart, kick: kick * INST_KICK, glow: v === 2 ? 0.85 + 0.3 * smart : 1 });
      rig(W, V3(0, 0.5, 0));
      const arc = P ? TRAIL_ARC.port : TRAIL_ARC.land;
      poseTrail(W.steer, H, smart, 2, arc, tintOf(v, 'steer'), { ...(v === 2 ? GROWN_TRAIL : {}), rise: P ? TRAIL_RISE.port : TRAIL_RISE.land });
      if (v === 1) skyOfMinds(W, T, t, P);
      const cam = P ? STEER_CAM.port : STEER_CAM.land;
      const pos = mix3(cam[0], cam[1], e);
      const c: Cam = { pos, tgt: cam[2], fov: P ? 50 : 30, ap: 0.01 };
      c.focus = pos.distanceTo(V3(0.15, 0.5, 0.05));
      c.pos.add(shake(t, CAM_KICK * kick + (v === 1 ? CAM_DRUM * ctx.clock.audio.kickP(t) : 0), 1));
      return c;
    }
    case 'needle': {
      const H = heroOf(W, v, 'needle');
      place(H, O);
      const smart = smartAt(T, t);
      const kick = kickFor(T, t, v);
      const tgt = V3(0, 0.5, 0).addScaledVector(HEAD, 100);
      H.update(t, { smart, wantsAt: tgt, mark: v === 1 ? H.bearingTo(tgt) : 0, sway: 0.5 + NEEDLE_SWAY_KICK * kick, kick: kick * INST_KICK });
      rig(W, V3(0, 0.5, 0));
      poseTrail(W.steer, H, smart, 2, P ? TRAIL_ARC.port : TRAIL_ARC.land, tintOf(v, 'needle'), v === 2 ? GROWN_TRAIL : {});
      // over the glass, looking down the needle; a slow drift round the dial
      const dial = H.anchor('dial');
      const hd = Math.atan2(HEAD.x, HEAD.z);
      const ang = hd + Math.PI + lerp(0.12, -0.04, e);
      const dist = P ? 1.3 : 1.05;
      const el = P ? 1.02 : 0.92;
      const pos = dial.clone().add(V3(Math.sin(ang) * dist * Math.cos(el), Math.sin(el) * dist, Math.cos(ang) * dist * Math.cos(el)));
      const c: Cam = { pos, tgt: dial.clone().addScaledVector(HEAD, P ? 0.02 : 0.05), fov: P ? 40 : 32, ap: 0.006 };
      c.focus = pos.distanceTo(H.anchor('needle'));
      c.pos.add(shake(t, CAM_KICK * kick, 2));
      return c;
    }
    case 'name':
    case 'sweep':
      return poseNameSweep(ctx, W, T, sp, t, e);
    case 'arrows':
      return v === 2 ? poseArrowsGrown(ctx, W, T, t, e) : poseArrows(ctx, W, T, t, e);
    case 'here':
    default:
      return poseHere(ctx, W, T, sp, t);
  }
}

/** ch2 STEER: a sky full of minds behind the hero, every lever pushed up on the beat, every trail its own way */
function skyOfMinds(W: World, T: ChorusTimes, t: number, P: boolean) {
  const F = V3(-0.45, -0.25, -0.86).normalize();
  const R = new THREE.Vector3().crossVectors(F, V3(0, 1, 0)).normalize();
  W.flock.group.visible = true;
  for (let i = 0; i < W.flock.n; i++) {
    if (i >= MINDS.n) {
      W.flock.set(i, { pos: O0, scale: 0, visible: false });
      continue;
    }
    const d = lerp(MINDS.near, MINDS.far, h1(i * 3.1));
    const pos = V3(0, 0.5, 0)
      .addScaledVector(F, d)
      .addScaledVector(R, (h1(i * 5.3) - 0.5) * MINDS.spread * (d / MINDS.far) * (P ? 0.6 : 1.4))
      .add(V3(0, (h1(i * 7.7) - 0.35) * 7 * (d / MINDS.far) * (P ? 1.6 : 1), 0));
    const yaw = h1(i * 2.2) * Math.PI * 2;
    const head = h1(i * 9.4) * Math.PI * 2;
    const delay = (i % 4) * 0.11 + h1(i) * 0.05;
    const s = smartAt(T, t - delay);
    const sc = 0.55 + 0.35 * h1(i * 4.4);
    W.flock.set(i, { pos, scale: sc, yaw, smart: s, wants: head });
    // its trail: the needle's bearing in the world
    const dir = V3(Math.sin(yaw + head), 0.12 * (h1(i * 6.6) - 0.3), Math.cos(yaw + head)).normalize();
    const tr = W.skyTrails[i];
    if (tr) poseTrail(tr, { dial: pos.clone().add(V3(0, 0.48 * sc, 0)), dir, s: sc }, Math.max(0.45, s), i + 7, 0.3, COMPASS_TINT.alien, { len: MINDS.trail, bright: 0.3, width: 0.2, defocus: 0.3 });
  }
  W.flock.commit();
}
const O0 = new THREE.Vector3();

/** face a drawn nest to the camera, tipped so we see into the bowl */
function faceNest(N: DrawnNest, at: THREE.Vector3, r: number, cam: THREE.Vector3) {
  N.group.visible = true;
  N.group.position.copy(at);
  N.group.scale.setScalar(r);
  N.group.rotation.set(0, 0, 0);
  N.group.lookAt(cam);
  N.group.rotateX(NEST_TILT);
}
/** face a structure to the camera, tilted so its ring reads as an ellipse */
function faceHab(H: Habitat, at: THREE.Vector3, r: number, cam: THREE.Vector3) {
  H.group.visible = true;
  H.group.position.copy(at);
  H.group.scale.setScalar(r);
  H.group.rotation.set(0, 0, 0);
  H.group.lookAt(cam);
  H.group.rotateY(HAB_YAW);
  H.group.rotateX(HAB_TILT);
}
/** the structure's build on "build", "it", "for", "you" (stages 1..4), then it keeps turning */
function buildAt(T: ChorusTimes, t: number, lag = 0) {
  const marks = [T.build, T.it4, T.for4, T.you4];
  let b = 0;
  for (const m of marks) b += smooth(seg(t, m - 0.03 + lag, m + 0.3 + lag));
  return b;
}

function poseNameSweep(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span, t: number, e: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  const H = v === 2 ? W.grown : W.alien;
  const st = P ? NAME_STAGE.port : NAME_STAGE.land;
  const cam = st.cam.map(SN);
  const sweeping = sp.shot === 'sweep';
  // camera: NAME frames the whole instrument low and its drawing beside it; SWEEP eases back to take in its own structure
  const k = sweeping ? easeInOutCubic(seg(t, T.never4 - SWEEP_EASE[0], T.build + SWEEP_EASE[1])) : 0;
  const drift = sweeping ? 1 : e;
  const camPos = mix3(cam[0], cam[2], k).add(V3(0, 0, 0).addScaledVector(NAME_F, 0.12 * drift));
  const camTgt = mix3(cam[1], cam[3], k);
  // the Milky Way low behind the instrument (NAME_BAND), placed by SWEEP's resting frame
  if (v < 2 && NAME_BAND.on) {
    const f = cam[3].clone().sub(cam[2]).normalize();
    const r = new THREE.Vector3().crossVectors(f, V3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    const core = f.clone().addScaledVector(r, NAME_BAND.a).addScaledVector(u, NAME_BAND.b).normalize();
    const tan = u.clone().multiplyScalar(Math.cos(NAME_BAND.tilt)).addScaledVector(r, Math.sin(NAME_BAND.tilt));
    W.sky.mat.uniforms.uPole.value.crossVectors(core, tan).normalize();
    W.sky.mat.uniforms.uCore.value.copy(core);
  }
  place(H, O0, Math.atan2(camPos.x, camPos.z) + HERO_TURN);
  const habAt = SN(st.hab);
  const nestAt = SN(st.nest);
  H.update(t, { smart: 1, wantsAt: sweeping ? habAt : nestAt, sway: 0.3 });
  rig(W, V3(0, 0.5, 0));
  const from = H.anchor('needleTip').add(V3(0, 0.06, 0));
  const penCol = v === 2 ? '#8FB4FF' : '#EEF2FF';
  if (v === 2) {
    // ch3: it can draw OUR world, the human constellation, and it glows warm on "correct"...
    const C = W.city;
    C.group.visible = true;
    C.place(nestAt.clone().add(V3(0, 0.25, 0)), camPos.clone().sub(nestAt).normalize(), P ? CITY_SIZE.port : CITY_SIZE.land);
    // each part of our world forms on its own word, quickly (the stars fly in, then the lines draw)
    const g = (w: number) => smooth(seg(t, w - 0.04, w - 0.04 + CITY_PART));
    const reveal = t >= T.correct ? 1 : { ground: g(T.they3), family: g(T.name), kite: g(T.nest), heart: g(T.nest + (T.call - T.nest) * 0.5), home: g(T.call) };
    const glow = smooth(seg(t, T.correct, T.correct + 0.3)) * (sweeping ? lerp(1, 0.35, smooth(seg(t, T.never4, T.Lend[3]))) : 1);
    // the pen's path runs through the stars' FINAL places (they fly in, the pen must not jitter with them)
    C.update({ t, reveal: 1, glow, vis: 1 });
    const finalStars = C.stars();
    C.update({ t, reveal, glow, vis: sweeping ? lerp(1, 0.7, smooth(seg(t, T.never4, T.Lend[3]))) : 1 });
    if (!sweeping) {
      const Rn = new THREE.Vector3().crossVectors(NAME_F, V3(0, 1, 0)).normalize();
      const stars = finalStars.sort((a, b) => a.dot(Rn) - b.dot(Rn));
      W.pen.setPoints([from.clone(), ...stars]);
      const d = smooth(seg(t, T.they3, T.call + CITY_PART));
      W.pen.update({ draw: d, tail: Math.max(0, d - 0.05), bright: 2.0 * (1 - seg(t, T.correct + 0.1, T.correct + 0.5)), width: 3.2, head: 1, color: penCol, fade: 0.5 });
    } else {
      // ...and never builds it: it turns to its own blue pattern instead
      const M = W.pattern;
      M.group.visible = true;
      M.place(habAt, camPos.clone().sub(habAt).normalize(), P ? 1.9 : 2.6);
      let r = 0;
      for (const m of [T.build, T.it4, T.for4, T.you4]) r += 0.25 * smooth(seg(t, m - 0.02, m + 0.34));
      M.update({ t, reveal: r, vis: 1, spin: (t - T.build) * 0.15 });
      W.steer.setPoints(arcPath(from, habAt, { lift: V3(0, 0.8, 0) }));
      W.steer.update({ draw: smooth(seg(t, sp.t0, T.build + 0.05)), bright: 2.4, width: 5, head: 1, color: COMPASS_TINT.grown, fade: 0.04 });
    }
    return { pos: camPos, tgt: camTgt, fov: st.fov, ap: 0.006, focus: lerp(camPos.distanceTo(V3(0, 0.5, 0)), camPos.distanceTo(nestAt), 0.4) };
  }
  // the minds that draw: the hero, and in ch2 two more far off (small flock instruments)
  const minds: { from: THREE.Vector3; nest: DrawnNest; nestAt: THREE.Vector3; r: number; hab: Habitat; habAt: THREE.Vector3; habR: number; delay: number }[] = [
    { from, nest: W.nests[0], nestAt, r: st.nestR, hab: W.habitats[0], habAt, habR: st.habR, delay: 0 },
  ];
  if (v === 1) {
    W.flock.group.visible = true;
    const more = P ? MORE_MINDS.port : MORE_MINDS.land;
    // placed in the NAME frame (the camera's start), so they hold still through both shots
    const frame = new THREE.PerspectiveCamera(st.fov, ctx.cin.W / ctx.cin.H, 0.1, 1000);
    frame.position.copy(cam[0]);
    frame.lookAt(cam[1]);
    frame.updateMatrixWorld(true);
    const at = (x: number, y: number, d: number) => frame.position.clone().add(V3(x, y, 0.5).unproject(frame).sub(frame.position).normalize().multiplyScalar(d));
    const frameS = frame.clone();
    frameS.position.copy(cam[2]);
    frameS.lookAt(cam[3]);
    frameS.updateMatrixWorld(true);
    const atS = (x: number, y: number, d: number) => frameS.position.clone().add(V3(x, y, 0.5).unproject(frameS).sub(frameS.position).normalize().multiplyScalar(d));
    more.forEach((m, j) => {
      const na = at(m.x, m.y, m.d);
      const ha = atS(m.hx, m.hy, m.d);
      const ia = at(m.x, m.y - MORE_INST_DY, m.d * 0.97).add(V3(0, -0.35, 0));
      W.flock.set(j, { pos: ia, scale: 0.8, yaw: Math.atan2(cam[0].x - ia.x, cam[0].z - ia.z) + (m.x > 0 ? -0.5 : 0.5), smart: 1, wantsAt: na });
      minds.push({ from: ia.clone().add(V3(0, 0.55, 0)), nest: W.nests[j + 1], nestAt: na, r: MORE_NEST_R, hab: W.habitats[j + 1], habAt: ha, habR: MORE_HAB_R, delay: (j + 1) * PEN_STAGGER });
    });
    for (let i = more.length; i < W.flock.n; i++) W.flock.set(i, { pos: O0, scale: 0, visible: false });
    W.flock.commit();
  }
  minds.forEach((m, j) => {
    const N = m.nest;
    faceNest(N, m.nestAt, m.r, camPos);
    const tw0 = T.they3 + PEN_LEAD + m.delay;
    const tw1 = T.name + m.delay * 0.5;
    const ts1 = T.correct + STONES_END;
    const weave = smooth(seg(t, tw0, tw1));
    const stones = clamp01((t - tw1) / (ts1 - tw1)) * 11;
    const warm = smooth(seg(t, T.correct, T.correct + 0.22));
    const flash = hit(t, T.correct + 0.04, 0.3);
    // SWEEP: the pen slashes across on "never" and the nest breaks apart, strands and stones tumbling away
    const brk = sweeping ? Math.max(0, (t - (T.never4 + 0.02 + j * 0.05)) / BREAK_DUR) : 0;
    N.update({ t, weave: t >= ts1 ? 1 : weave, stones: t >= ts1 ? 11 : stones, warm, flash, brk, k: j ? 0.85 : 1 });
    const pen = W.pens[j];
    if (!sweeping) {
      const plan = penPlan(N, m.from, sp.t0 + m.delay, tw0 + 0.12, tw1, ts1);
      pen.setPoints(plan.pts);
      const d = penDraw(plan, t);
      const penK = 1 - seg(t, T.correct + 0.15, T.correct + 0.5);
      pen.update({ draw: d, tail: Math.max(0, d - 0.08), bright: (j ? 1.4 : 1.9) * penK, width: j ? 2.4 : 3.6, head: 1.2, fade: 0.6, color: penCol });
      if (j === 0) {
        // a fine beam from the needle to the pen's point: the mind is the one drawing it
        const head = pen.headPoint();
        W.steer.setPoints([m.from.clone(), mix3(m.from, head, 0.5).add(V3(0, 0.25, 0)), head]);
        W.steer.update({ draw: 1, tail: 0, bright: 0.9 * penK * smooth(seg(t, sp.t0, sp.t0 + 0.25)), width: 1.6, head: 0, color: penCol, fade: 0.05, taper: 0 });
      }
    } else {
      // the slash: in from the right, through the nest, out to the left
      const c = N.centreWorld();
      const R = m.r * 1.6;
      const right = new THREE.Vector3().crossVectors(camPos.clone().sub(c).normalize(), V3(0, 1, 0)).normalize().negate();
      pen.setPoints([c.clone().addScaledVector(right, R).add(V3(0, -0.35 * R, 0)), c.clone().addScaledVector(right, 0.3 * R).add(V3(0, -0.08 * R, 0)), c.clone().addScaledVector(right, -0.6 * R).add(V3(0, 0.15 * R, 0)), c.clone().addScaledVector(right, -1.4 * R).add(V3(0, 0.45 * R, 0))]);
      const tt = T.never4 + j * 0.05;
      const d = smooth(seg(t, tt - 0.16, tt + 0.16));
      pen.update({ draw: d, tail: Math.max(0, d - 0.4), bright: 2.6 * (1 - seg(t, tt + 0.2, tt + 0.55)), width: j ? 5 : 8, head: 1.2, color: penCol });
      // then each builds its own structure, stage by stage on the words, and it starts to turn
      faceHab(m.hab, m.habAt, m.habR, camPos);
      m.hab.update({ t, built: buildAt(T, t, j * 0.05), spin: Math.max(0, t - T.build) * HAB_SPIN + j, k: j ? 0.85 : 1 });
    }
  });
  if (sweeping) {
    W.steer.setPoints(arcPath(from, habAt, { lift: V3(0, 0.7, 0) }));
    W.steer.update({ draw: smooth(seg(t, T.never4 + 0.1, T.build + 0.05)), tail: Math.max(0, smooth(seg(t, T.build + 0.2, T.for4)) * 0.9), bright: 2.0, width: 4.5, head: 1, color: COMPASS_TINT.alien, fade: 0.2 });
  }
  const c: Cam = { pos: camPos, tgt: camTgt, fov: st.fov, ap: 0.006 };
  c.focus = lerp(camPos.distanceTo(V3(0, 0.5, 0)), camPos.distanceTo(sweeping ? habAt : nestAt), 0.45);
  if (v === 1) c.pos.add(shake(t, CAM_DRUM * ctx.clock.audio.kickP(t), 4));
  return c;
}

/** ARROWS (ch1, ch2): two identical instruments, same SMART; one climb that parts on "where" */
function poseArrows(ctx: SectionCtx, W: World, T: ChorusTimes, t: number, e: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  const B = W.birds;
  const A2 = W.alien2;
  const face = Math.atan2(-ARROWS_F.x, -ARROWS_F.z);
  const st = P ? ARROWS_STAGE.port : ARROWS_STAGE.land;
  place(B, SA([-PAIR_GAP, 0, 0]), face + 0.32);
  place(A2, SA([PAIR_GAP, 0, 0]), face - 0.32);
  const from = SA(st.from);
  const our = SA(st.our);
  const other = SA(st.other);
  B.update(t, { smart: 1, wantsAt: our, mark: B.bearingTo(our), sway: 0.15 });
  A2.update(t, { smart: 1, wantsAt: other, sway: 0.15 });
  rig(W, V3(0, 0.5, 0).addScaledVector(ARROWS_F, -0.2), 1.3);
  // the warm kicker sits by the birds' instrument (warm = theirs)
  W.warm.position.copy(SA([-1.6, 0.4, -0.9]));
  W.warm.intensity = 0.9;
  const cam = (P ? st.cam : ARROWS_END_L).map(SA);
  // the landing's aim lowered (ARROWS_LIFT): the instruments stand higher, the lyric under them
  cam[2].y -= P ? ARROWS_LIFT.p : ARROWS_LIFT.l;
  // the Milky Way behind the climb (ARROWS_BAND), placed by the landing frame
  if (ARROWS_BAND.on) {
    const f = cam[2].clone().sub(cam[1]).normalize();
    const r = new THREE.Vector3().crossVectors(f, V3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    const core = f.clone().addScaledVector(r, ARROWS_BAND.a).addScaledVector(u, ARROWS_BAND.b).normalize();
    const tan = u.clone().multiplyScalar(Math.cos(ARROWS_BAND.tilt)).addScaledVector(r, Math.sin(ARROWS_BAND.tilt));
    W.sky.mat.uniforms.uPole.value.crossVectors(core, tan).normalize();
    W.sky.mat.uniforms.uCore.value.copy(core);
  }
  // its own structure, where the other arrow lands
  faceHab(W.habitat, other, st.ringS, cam[0]);
  W.habitat.update({ t, built: 4, spin: (t - T.build) * HAB_SPIN, k: 0.85 });
  // the arrows: one point, the same climb (identical), then they part on "where"
  const up = V3(0, 1, 0).addScaledVector(ARROWS_F, 0.35).normalize();
  const split = from.clone().addScaledVector(up, st.climb);
  const R = new THREE.Vector3().crossVectors(ARROWS_F, V3(0, 1, 0)).normalize();
  const build = (to: THREE.Vector3, side: number, bow = st.bow) => [from.clone(), from.clone().addScaledVector(up, st.climb * 0.5).addScaledVector(R, side * 0.03), split.clone().addScaledVector(R, side * 0.12), mix3(split, to, 0.45).addScaledVector(R, side * bow).add(V3(0, bow * 0.4, 0)), to];
  W.arrows[0].setPoints(build(our, -1));
  W.arrows[1].setPoints(build(other, 1));
  const launch = T.aiming5 - 0.04;
  // equal speed: the shared climb is done exactly on "where", then they part; both arrive by the end of the line
  const ctl = build(our, -1);
  const segLen = (k: number) => ctl[k + 1].distanceTo(ctl[k]);
  const split01 = (segLen(0) + segLen(1)) / ctl.slice(0, -1).reduce((a, _, k) => a + segLen(k), 0);
  const dAt = (dl = 0) => (t < T.where5 + dl ? split01 * easeInOutCubic(seg(t, launch + dl, T.where5 + dl)) : split01 + (1 - split01) * smooth(seg(t, T.where5 + dl, T.Lend[4] + 0.2 + dl)));
  const d = dAt();
  // the same white up to the fork; then each takes its destination's colour (ARROWS_TINT)
  const tk = ARROWS_TINT.k * smooth(clamp01((d - split01) / (ARROWS_TINT.over * (1 - split01))));
  W.arrows.forEach((a, i) => a.update({ draw: d, tail: 0, bright: 2.2, width: 6.5, head: 1.1, color: new THREE.Color('#EEF2FF').lerp(new THREE.Color(i === 0 ? ARROWS_TINT.our : ARROWS_TINT.other), tk), fade: 0.03, taper: 0.15 }));
  // the launch's light on the brass (ARROWS_LAUNCH)
  W.arrows[0].headPoint(W.launch.position);
  W.launch.distance = ARROWS_LAUNCH.dist;
  W.launch.intensity = ARROWS_LAUNCH.k * smooth(seg(t, launch, launch + ARROWS_LAUNCH.rise)) * (1 - smooth(seg(t, launch + ARROWS_LAUNCH.fade[0], launch + ARROWS_LAUNCH.fade[1])));
  if (v === 1) {
    // ch2: the birds' flock flies together to their star; the other minds fan out, each its own way
    for (let i = 0; i < FLOCK_ARROWS + FAN_ARROWS; i++) {
      const tr = W.skyTrails[i];
      const warm = i < FLOCK_ARROWS;
      const j = warm ? i : i - FLOCK_ARROWS;
      const off = R.clone().multiplyScalar((h1(i * 3.3) - 0.5) * 0.5).add(V3(0, (h1(i * 5.1) - 0.5) * 0.4, 0));
      const to = warm ? our.clone().add(off.clone().multiplyScalar(0.25)) : SA([lerp(-1.5, 9, j / (FAN_ARROWS - 1)) * (P ? 0.55 : 1), lerp(8.5, 1.5, (j * 0.37) % 1) * (P ? 1.4 : 1), 9 + 4 * h1(i)]);
      const pts = build(to, warm ? -1 : 1, warm ? st.bow * (0.85 + 0.3 * h1(i)) : st.bow * (0.5 + h1(i * 2.7))).map((p, k) => (k > 0 && k < 4 ? p.add(off) : p));
      tr.setPoints(pts);
      tr.update({ draw: dAt(0.04 * (i % 5)), tail: 0, bright: warm ? 1.9 : 1.4, width: 3.2, head: 0.9, color: warm ? CN.ember : '#DDE6FF', fade: 0.03, taper: 0.3 });
    }
  }
  W.star.mesh.visible = true;
  W.star.place(our);
  W.star.mesh.userData.at = our.clone();
  W.star.update({ t, glow: 0.9 + 0.5 * hit(t, T.were5, 0.4) + 1.0 * hit(t, T.here6, 0.5), size: 34 });
  // camera: close on the two throttles (same SMART), then on "aiming" back and up into the sky with the arrows
  // (9:16: from a frame that holds both instruments whole, ARROWS_WHOLE_P)
  const whole = P && ARROWS_WHOLE_P.on > 0;
  const near = (whole ? ARROWS_WHOLE_P.near : P ? ARROWS_NEAR.port : ARROWS_NEAR.land).map(SA);
  const kb = easeInOutCubic(seg(t, launch - ARROWS_PULL[0], launch + ARROWS_PULL[1]));
  const pos = mix3(near[0], mix3(cam[0], cam[1], e), kb);
  const tgt = mix3(near[1], cam[2], kb);
  const c: Cam = { pos, tgt, fov: P ? lerp(whole ? ARROWS_WHOLE_P.fov : 46, 58, kb) : lerp(34, 42, kb), ap: lerp(0.01, 0.006, kb) };
  c.focus = lerp(pos.distanceTo(V3(0, 0.6, 0)), pos.distanceTo(V3(0, 0.6, 0)), kb);
  if (v === 1) c.pos.add(shake(t, CAM_DRUM * ctx.clock.audio.kickP(t), 5));
  return c;
}

/** ARROWS (ch3): YOUR NEST, the human constellation, and the grown mind's blue trail sweeping the whole sky round it */
function poseArrowsGrown(ctx: SectionCtx, W: World, T: ChorusTimes, t: number, e: number): Cam {
  const P = ctx.cin.portrait;
  const st = P ? ARROWS_STAGE.port : ARROWS_STAGE.land;
  const ca = P ? CITY_ARROWS.port : CITY_ARROWS.land;
  const face = Math.atan2(-ARROWS_F.x, -ARROWS_F.z);
  const G = W.grown;
  const gr = P ? GROWN_ARROWS_R.p : GROWN_ARROWS_R.l;
  const gf = P ? GROWN_ARROWS_R.fp : GROWN_ARROWS_R.fl;
  const dr = gr - PAIR_GAP * 0.9;
  place(G, SA([gr, 0, gf]), face + (P ? GROWN_ARROWS_R.yp : GROWN_ARROWS_R.yl));
  const cam = st.cam.map(SA);
  const C = W.city;
  C.group.visible = true;
  const cc = SA(ca.city);
  C.place(cc, cam[1].clone().sub(cc).normalize(), ca.w);
  C.update({ t, reveal: 1, glow: 1 + 0.4 * hit(t, T.here6, 0.5), vis: 1 });
  W.star.mesh.userData.at = C.anchor('heart');
  // the sweep: up from the instrument, wide round the constellation's bounds, out across the whole sky
  const pts = ca.sweep.map((p, i) => SA(i < 2 ? [p[0] + dr * (i === 0 ? 1 : 0.5), p[1], p[2] + gf * (i === 0 ? 1 : 0.5)] : p));
  const bs = C.bounds();
  for (const p of pts) {
    const dv = p.clone().sub(bs.center);
    const min = bs.radius * 1.5;
    if (dv.length() < min) p.copy(bs.center).addScaledVector(dv.normalize(), min);
  }
  G.update(t, { smart: 1, wantsAt: pts[2], sway: 0.25, glow: 1 });
  rig(W, V3(0, 0.5, 0), 1.3);
  W.steer.setPoints(pts);
  // it launches with the line and has crossed the whole sky by the end of "It was never aiming here"
  const d = smooth(seg(t, T.they5 - 0.1, T.Lend[5]));
  W.steer.update({ draw: d, tail: 0, bright: 2.8, width: 7.5, head: 1.2, color: COMPASS_TINT.grown, fade: 0.05, taper: 0.3 });
  const pos = mix3(cam[0], cam[1], e);
  const c: Cam = { pos, tgt: cam[2], fov: P ? 58 : 42, ap: 0.006 };
  c.focus = pos.distanceTo(P ? V3(0, 0.6, 0) : SA([gr, 0.6, gf]));
  return c;
}

/** HERE: back to the birds' hill; a sky of other minds' trails, none near the tiny warm point */
function poseHere(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  W.sky.mesh.visible = false;
  W.key.intensity = W.rim.intensity = W.warm.intensity = W.fill.intensity = 0;
  W.warm.distance = 0;
  W.hill.group.visible = true;
  const home = V3(HOME.x, groundY(HOME.x, HOME.z), HOME.z);
  const k = v === 2 ? easeInOutCubic(seg(t, sp.t0 + HERE3_PULL.start, sp.t0 + HERE3_PULL.start + HERE3_PULL.len)) : easeInOutCubic(seg(t, sp.t0, sp.t0 + HERE_PULL));
  const H0 = P ? HERE_CAM.port : HERE_CAM.land;
  // their nest glows (pulses on "Never"); the two of them stand beside it, looking up at the sky
  W.home.update({ t, count: 11, glow: 1, flash: 0.6 * hit(t, T.never8, 0.4) });
  // they stand on the slope (each on its own ground point) and look at each other over the nest, a little up
  const ground = (o: THREE.Vector3) => {
    const p = home.clone().add(o);
    p.y = groundY(p.x, p.z);
    return p;
  };
  const himAt = ground(HERE_BIRDS.him);
  const herAt = ground(HERE_BIRDS.her);
  W.him.pose({ t, pos: himAt, yaw: HERE_BIRDS.himYaw, action: 'idle', look: herAt.clone().add(HERE_BIRDS.look), scale: HERE_BIRDS.scale });
  W.her.pose({ t, pos: herAt, yaw: HERE_BIRDS.herYaw, action: 'idle', look: himAt.clone().add(HERE_BIRDS.look), scale: HERE_BIRDS.scale });
  // the nest's warmth carries: a soft warm point on the crest as the camera pulls away
  W.heads.mesh.visible = true;
  for (let i = 1; i < W.heads.n; i++) W.heads.hide(i);
  // the warmest point in the frame (it must read on a phone): a hot core and a wide soft halo, brighter as we pull away
  const pulse = 1 + 0.5 * hit(t, T.never8, 0.5);
  W.heads.set(0, home.clone().add(V3(0, 0.08, 0)), { size: lerp(HERE_GLOW.core[0], HERE_GLOW.core[1], k) * pulse, color: new THREE.Color(CN.emberHot).multiplyScalar(lerp(HERE_GLOW.coreK[0], HERE_GLOW.coreK[1], k) * pulse), spikes: 0.35 * k });
  W.heads.set(HALO_SLOT, home.clone().add(V3(0, 0.12, 0)), { size: lerp(HERE_GLOW.halo[0], HERE_GLOW.halo[1], k) * pulse, color: new THREE.Color(CN.ember).multiplyScalar(lerp(HERE_GLOW.haloK[0], HERE_GLOW.haloK[1], k) * pulse), spikes: 0 });
  // and its warm light on the two birds and the grass round it
  W.warm.position.copy(home).add(V3(0, 0.12, 0.05));
  W.warm.intensity = HERE_GLOW.light * pulse;
  W.warm.distance = 2.5;
  // other minds' trails: slow comets high in the sky, each on its own heading, none near the hill
  const n = v === 1 ? HERE_TRAILS[1] : v === 2 ? HERE_TRAILS[2] : HERE_TRAILS[0];
  const camEnd = H0[1].clone();
  camEnd.y = groundY(camEnd.x, camEnd.z) + HERE_CLEAR[1];
  const F0 = H0[3].clone().sub(camEnd).setY(0).normalize();
  const R0 = new THREE.Vector3().crossVectors(F0, V3(0, 1, 0)).normalize();
  const elMax = P ? HERE_SKY.elMaxP : HERE_SKY.elMax;
  for (let i = 0; i < n; i++) {
    const tr = W.skyTrails[i];
    const az = lerp(-HERE_SKY.az, HERE_SKY.az, (i + 0.5) / n + (h1(i * 3.7 + 1) - 0.5) / n) * (P ? 0.55 : 1);
    const el = lerp(HERE_SKY.elMin, elMax, h1(i * 5.9 + 2));
    const D = 200 + 120 * h1(i * 8.3 + 3);
    const mid = camEnd.clone().addScaledVector(F0, D * Math.cos(el) * Math.cos(az)).addScaledVector(R0, D * Math.cos(el) * Math.sin(az)).add(V3(0, D * Math.sin(el), 0));
    const tilt = (h1(i * 2.9 + 4) - 0.5) * 0.7;
    const sgn = h1(i * 6.1 + 5) > 0.5 ? 1 : -1;
    const dir = R0.clone().multiplyScalar(Math.cos(tilt) * sgn).add(V3(0, Math.sin(tilt), 0)).normalize();
    const L = HERE_SKY.len;
    // a gentle arc, bowing up
    tr.setPoints(arcPath(mid.clone().addScaledVector(dir, -L / 2), mid.clone().addScaledVector(dir, L / 2), { lift: V3(0, L * 0.08, 0), n: 24 }));
    const d = clamp01(HERE_SKY.start + (t - sp.t0) * HERE_SKY.speed * (0.8 + 0.4 * h1(i * 7.1)) + h1(i * 4.1) * 0.35);
    tr.update({ draw: d, tail: Math.max(0, d - HERE_SKY.tail), fade: 0.9, bright: 1.1, width: 1.6, head: 0.6, color: COMPASS_TINT.alien, defocus: 0, taper: 0.6 });
    // the comet's soft head
    W.heads.set(1 + i, tr.headPoint(), { size: 11, color: new THREE.Color(CN.moon).multiplyScalar(1.6), spikes: 0.15 });
  }
  W.heads.commit();
  if (v === 2) {
    // ch3: the grown mind's trail crosses the whole sky, far above the hill; the birds' needle stays on their eleven
    // an arc across the whole visible sky, edge to edge, high over the hill (never near it)
    const se = P ? SKY_SWEEP.port : SKY_SWEEP.land;
    const sweepPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      const az = lerp(-SKY_SWEEP.az, SKY_SWEEP.az, f);
      const el = se[0] + (se[1] - se[0]) * Math.sin(Math.PI * f);
      sweepPts.push(camEnd.clone().addScaledVector(F0, SKY_SWEEP.d * Math.cos(el) * Math.cos(az)).addScaledVector(R0, SKY_SWEEP.d * Math.cos(el) * Math.sin(az)).add(V3(0, SKY_SWEEP.d * Math.sin(el), 0)));
    }
    W.steer.setPoints(sweepPts);
    W.steer.update({ draw: smooth(seg(t, sp.t0 - 0.4, T.Lend[6] + 0.3)), tail: 0, bright: 3.4, width: 9, head: 1.3, color: COMPASS_TINT.grown, defocus: 0, taper: 0.2 });
    const B = W.birds;
    const at = home.clone().add(BIRDS_INST.at);
    at.y = groundY(at.x, at.z) + 0.01;
    const star = home.clone().addScaledVector(BIRD_STAR, 300);
    place(B, at, 0.6, BIRDS_INST.size);
    B.update(t, { smart: 0.9, wantsAt: star, mark: B.bearingTo(star), sway: 0, glow: 1 });
    W.star.mesh.visible = true;
    W.star.place(star);
    W.star.update({ t, glow: 1.1, size: 26 });
    // a macro on their instrument, then the pull-back
    const H3 = P ? HERE3_CAM.port : HERE3_CAM.land;
    const k0 = easeInOutCubic(seg(t, sp.t0, sp.t0 + 0.9));
    const p0 = home.clone().add(mix3(H3[0], H3[0].clone().multiplyScalar(HERE3_MACRO_PUSH), k0)).add(BIRDS_INST_SHIFT);
    const t0 = home.clone().add(H3[1]).add(BIRDS_INST_SHIFT);
    // from the macro, crane up and back over the two of them, tilting to the sky the blue trail crosses
    const e3 = (P ? HERE3_END.port : HERE3_END.land).clone().multiplyScalar(k);
    const m3 = P ? HERE3_MID.port : HERE3_MID.land;
    const p1 = mix3(H0[0].clone().add(m3.pos), H0[1], k).add(e3);
    p1.y = groundY(p1.x, p1.z) + lerp(HERE3_CLEAR[0], HERE3_CLEAR[1], Math.sqrt(k));
    const kk = smooth(seg(t, sp.t0 + HERE3_HANDOFF[0], sp.t0 + HERE3_HANDOFF[1]));
    const pos = mix3(p0, p1, kk);
    const tgt = mix3(t0, mix3(H0[2].clone().add(m3.aim), H0[3], k).add(V3(0, HERE3_TILT * k, 0)).add(e3), kk);
    return { pos, tgt, fov: P ? lerp(44, 54, kk) : lerp(34, 38, kk), ap: lerp(0.004, 0.002, k), focus: pos.distanceTo(mix3(t0, home, kk)) };
  }
  // from the two of them by their warm nest, up and back until the hill is a tiny warm point
  const pos = mix3(H0[0], H0[1], k);
  pos.y = groundY(pos.x, pos.z) + lerp(HERE_CLEAR[0], HERE_CLEAR[1], Math.sqrt(k));
  const tgt = mix3(H0[2], H0[3], k);
  return { pos, tgt, fov: P ? 54 : 38, ap: lerp(0.01, 0.002, k), focus: pos.distanceTo(home) };
}
