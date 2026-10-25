import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, shake, hit, path } from '../../../kit/anim.ts';
import { CnWorld, groundY, SKY, NIGHT_GRADE, type Clearing } from '../../../heroes/cn-world.ts';
import { Nest, drawNote } from '../../../heroes/cn-nest.ts';
import { MindInstrument, CompassFlock, compassReady, moonEnv, MindTrail, WarmStar, BIRD_STAR } from '../../../heroes/cn-compass.ts';
import { V3 } from '../copy.ts';
import { CN } from '../palette.ts';
import { v3Times, eighthsFrom, type V3Times } from './v3-time.ts';
import { tag, bracket, dashed, safeNote, EDGE } from './v3-hud.ts';
import { slabGeometry, boulderGeometry, BOULDER_CROWN, stoneMaterial, V, h1 } from './v3-set.ts';
import { Bird, Flock, type BirdPose } from '../../../heroes/cn-birds.ts';
import { Festival, GRID, NEST_X, SLAB_TOP, GRID_AT } from './v3-fest.ts';
import { Parting, PERCH, RIVER_AT, HOME_AT, SPLIT, SPLIT_U, PART_DIR, DEST_AHEAD, flightPos, flightDir, coursePoints, type Who } from './v3-flight.ts';

/**
 * VERSE 3 · 100.6–144.3 · "Wisdom sharpens the answer" (builder D).
 * Storyboard: docs/storyboard-06.md (VERSE 3). Brief: docs/book/06-correct-nest.md.
 * Book: Ch. 5 (91 = 7 x 13, the cynics, the girl-bird on shared hearts); Ch. 1
 * (smart people agree about traffic but drive to different places).
 * First the boy-bird (A–C), then the girl-bird from "Two clever birds" (D–G).
 *
 * Shots (each cuts CUT_LEAD before its first word):
 *   A  t0 → "Till"       LONG AGO · THE FESTIVAL OF NESTS. A crane down into the valley
 *                        full of glowing nests; the grand 91-stone nest glows warm on its
 *                        plinth, ringed by admiring birds. Margin: "91 stones" on
 *                        "ninety-one", "?" on "fooled".   "But look how far we've come, love, ninety-one once fooled us all"
 *   B  → "Every"         From above: the wise old bird walks in, pecks the heap on "laid";
 *                        the stones slide out into 7 rows x 13, one row per eighth note from
 *                        "seven" (count-off 1–7), "13 in a row" on "thirteen"; on "wall to
 *                        wall" the rectangle is traced, "91 = 7 × 13 ✗", the glow drains to
 *                        grey and the crowd looks away.   "Till someone laid out seven rows of thirteen, wall to wall"
 *   C  → "Two"           The birds' own instrument in the grass: the SMART throttle climbs a
 *                        notch per word while each age's nest rises behind it, bigger and
 *                        still correct (7, 37, 97, 409, 3,001 ✓); the WANTS needle never moves
 *                        off the warm star. On "won't the wise ones end up here?" the camera
 *                        cranes up to the sky: dashed paths from far worlds down to the nests,
 *                        "wiser minds → here?" (the boy-bird's hope).   "Every age we're getting wiser, won't the wise ones end up here?"
 *   D  → "One"           Two birds on a stone on the crest; the wind is drawn across the sky.
 *                        Each reads it ("WIND → EAST" over each head); "SAME FORECAST" joins
 *                        them on "same"; they lift off together on "and" and start to part.   "Two clever birds can read the winds the same, and still they part"
 *   E  → "We"            The wide: her trail to the moonlit river (RIVER), his to the lit nest
 *                        at home (HOME), from one split point (SAME FORECAST pinned there);
 *                        "same forecast · different destinations".   "One flies off to the river, one flies home. Smart's not the heart."
 *   F  → "Wisdom"        A flock on the crest, a small compass at each bird's feet; the needles
 *                        jitter, then settle one by one on the same warm star on "same hearts";
 *                        the camera tilts up the needles' line to the star. SAME HEARTS · SAME NORTH.   "We agree on nests because we hatched with the same hearts inside"
 *   G  → t1              Back at the grey 7 x 13: the instrument in front, the grid a blur
 *                        behind; on "Wisdom" the throttle climbs and on "sharpens" the focus
 *                        racks: the answer snaps sharp (SMART → SHARPER ANSWER). On "heart"
 *                        the focus racks back to the needle, locked on the warm star
 *                        (HEART → WHERE TO STEER).   "Wisdom sharpens up the answer. It's the heart that picks the side."
 *
 * Heroes: builder A's heroes/cn-world.ts (world, sky, moon rig) and cn-nest.ts (stones,
 * glow, the grid), builder C's heroes/cn-compass.ts (instrument, flock, trails).
 * and builder A's heroes/cn-birds.ts (the sparrow bird-aliens: him, her, the elder, the crowd).
 * Words: copy.ts V3. Word times: v3-time.ts. Edit map: ../EDIT.md (Verse 3).
 */

// ---------------------------------------------------------------- tweakables
/** every cut lands this long before its line's first word */
const CUT_LEAD = 0.08;
/** A: the crane down lasts until this long after "But" */
const A_CRANE = 0.9;
/**
 * A: the camera path (festival-local): over the valley at the moon → beside the crowd (the crane lands by
 * "But" + A_CRANE) → low and close on the heap, the moon raking across it from behind-left (landed by
 * "ninety-one" + A_PUSH_END) → a slow drift round it through "fooled us all"
 */
const A_PATH = {
  l: [V(1.2, 2.0, 8.5), V(1.25, 1.12, 4.1), V(-0.02, 0.5, 0.92), V(-0.16, 0.47, 0.84)],
  p: [V(1.0, 2.4, 10.5), V(1.0, 1.3, 5.0), V(-0.12, 0.56, 1.25), V(-0.26, 0.52, 1.14)],
};
/** A: the moon's shadow map covers this half-width round the heap in the close push (m; smaller = crisper) */
const A_SHADOW = 0.7;
/** A: the push in to the heap ends this long after "ninety-one" starts */
const A_PUSH_END = 0.25;
/**
 * A: the push in to the heap is timed by the log of its distance to the heap (1), so the picture grows at an even
 * rate and settles softly; timed in metres (0), the zoom bunched up as the lens neared the heap (round 3: 9:16
 * peaked 58 px/frame at 104.8, 16:9 31). Values in between blend the two.
 */
const A_PUSH_LOG = 1;
/** A: the push's ease: smooth() peaks at 1.5x its mean speed (easeInOutCubic, the crane's ease, peaks at 3x) */
const A_PUSH_EASE = smooth;
/** C: the tilt up to the sky turns the lens's view direction evenly (1); 0 eases the aim point instead, which bunched
 *  the turn into its first half second (round 3: 48 px/frame in 9:16 at 117.6, 41 in 16:9) */
const C_TILT_DIR = 1;
/** A: where the first frame looks (festival-local): up at the big moon over the valley's lights */
const A_SKY = V(-6, 5.5, -22);
/** A: the storybook chip shows from t0 + CHIP_IN until this long after "ninety-one" */
const CHIP_IN = 0.5;
const CHIP_OUT = 0.6;
/** B: each grid row takes one eighth note to slide in; the count-off pops this long after it lands */
const ROW_TICK_LAG = 0.02;
/** B: the old bird walks in over this long from "someone" (G and A only: B hops it in, OLD_HOPS) */
const OLD_WALK = 0.75;
/** D/E: how long each hand-over between the birds' actions blends (s): perched → lift-off, lift-off → flight,
 *  flight → landing, landed → perched (Bird.poseBlend) */
const FLIGHT_BLEND = { lift: 0.12, fly: 0.22, land: 0.15, perch: 0.3 };
/** B: the old bird's two hops to the heap: takeoffs (s after "someone") */
const OLD_HOPS: [number, number] = [-0.12, 0.16];
/** B: the glow drains over [wall1 + DRAIN_LAG, wallEnd + DRAIN_TAIL] */
const DRAIN_LAG = 0.35;
const DRAIN_TAIL = 0.15;
/** B: how far the camera pans right with the stones (m) */
const B_PAN = 0.32;
/** B: the heap's glow follows the stones still in it, down to this floor, until "wall to wall" drains the rest */
const GLOW_FLOOR = 0;
/** B: the camera's kick as the last row lands (m): 0, the camera holds still */
const B_LAST_ROW_KICK = 0;
/** B: shutter for the sliding stones (fraction of a frame) */
const B_SHUTTER = 0.35;
/** C: the history's nests (copy.ts V3.history.counts): distance along the line from the instrument (m) and side offset */
const HIST_AT: [number, number][] = [
  [0.8, 0.3],
  [1.5, 0.8],
  [2.6, 1.5],
  [4.4, 2.5],
  [8.0, 4.4],
];
/** C: the instrument (world x, z) and its size (m tall) */
const HIST_INST = { x: -6.2, z: 1.6 };
const INST_H = 0.2;
/** C: how far the instrument is turned from throttle-to-camera (rad) */
const C_INST_TURN = 0.75;
/** C: each age's nest rises over this long from its word */
const RISE = 0.32;
/** C: the throttle's level per age (0..1) */
const SMART_STEPS = [0.12, 0.3, 0.48, 0.66, 0.84];
/** E: the long lens (vertical fov, degrees; ~40° across in both aspects), how far behind the split it starts (m), how far it pushes forward, its height above the split [start, end] and how far ahead it looks */
const E_FOV = { l: 27, p: 66 };
const E_BACK = { l: 2.7, p: 2.6 };
const E_PUSH = 0.5;
const E_UP: [number, number] = [0.25, 0.55];
const E_LOOK = 4;
/** E: the two birds split this long after "One" */
const SPLIT_LAG = 0.05;
/** D: forecast cards appear this long after "read" */
const CARD_LAG = 0.05;
/** D: lift-off starts this long before "and" */
const LIFT_LEAD = 0.15;
/** D/E: each bird's flight: [start of the shared climb, split, arrival] keyed to words below */
/** D: the lift-off clip's length (s); the wingbeat rate after it (clip seconds per second) */
const LIFTOFF = 0.55;
/** D: the feet leave the rock this long after the lift-off starts (the jump in the clip) */
const JUMP_AT = 0.2;
const FLAP = 1.1;
/** F: the flock (n birds + compasses), where it sits on the crest, the settle stagger (s) */
const FLOCK_N = 8;
const FLOCK_AT = { x: 7.2, z: -0.6 };
const SETTLE_STAGGER = 0.075;
/** F: the stone ledge the flock stands on (its top above the turf), and how far in front of each bird its compass sits */
const FLOCK_LEDGE = 0.46;
const FLOCK_COMPASS_FWD = 0.2;
/** F: the birds stand side by side along world x (across the camera's view), this far apart, all facing -x
 * (toward the warm star's side); the camera sits on the +z side, the moon behind them (silhouettes, as in D) */
const FLOCK_GAP = 0.46;
const FLOCK_ROW = V(1, 0, 0);
const FLOCK_FACE = -Math.PI / 2;
/** F: each compass stands in front of its bird (toward -x) and a little toward the camera (m) */
const FLOCK_COMPASS_AT = V(-0.2, 0, 0.13);
/** F: the compasses' size (m tall) */
const FLOCK_COMPASS = 0.12;
/** F: the cut from the compasses to the wide under the warm star lands this long before "inside" */
const F_CUT_LEAD = 0.05;
/** G: lens aperture (the grid behind the instrument falls soft until "sharpens") */
const G_APERTURE = 0.012;
/** sub-frames for the shots with shallow focus (smooth bokeh); G racks focus across a deep set */
const SOFT_SAMPLES = 14;
const G_SAMPLES = 20;
/** G: the instrument on the plinth in front of the grid (plinth-local offset from the grid centre) */
const G_INST = V(0.5, 0, 0.42);
/** G in 9:16: the instrument sits nearer the lens (bigger, low in the tall frame) */
const G_INST_P = V(0.34, 0, 0.66);
/** G: the throttle climbs over "Wisdom"; the focus racks to the grid on "sharpens", back on "heart" */
const RACK = 0.45;
/** the wide shots push the dense grass this far ahead of the set, so the meadow runs further toward the ridges (m) */
const A_GRASS_AHEAD = 12;
const E_GRASS_AHEAD = 16;
/** the birds' warm star (builder C's BIRD_STAR): how far out it's drawn and its size (px at 1080) */
const STAR_DIST = 250;
const STAR_PX = 30;
/** the needle's hairline toward the warm star is at most this much of the frame's short side */
const STARLINE_MAX = 0.42;
/** the trampled festival ground round the plinth (m) */
const FEST_CLEAR = 1.75;
/** distance haze over the land (cn-world; lower = the far valley stays dark) */
const HAZE = 0.2;
/** the camera-side fill per shot (the moon backlights these; 0 = none) */
const CAM_FILL: Partial<Record<Shot, number>> = { B: 0.12, F: 0.15, D: 0.05, E: 0.6 };
/** grades */
/** deeper blacks than the world's base grade (the bar's frames sit on true black) */
const CONTRAST = 1.13;
const LIFT: [number, number, number] = [0.002, 0.003, 0.008];
const MEMORY_GRADE = { warm: [1.04, 1.0, 0.94] as [number, number, number], vignette: 0.55 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
interface World {
  world: CnWorld;
  fest: Festival;
  part: Parting;
  hist: Nest[];
  histRock: THREE.Mesh;
  inst: MindInstrument;
  flock: CompassFlock;
  flockBirds: Flock;
  him: Bird;
  her: Bird;
  trailHim: MindTrail;
  trailHer: MindTrail;
  star: WarmStar;
  ledge: THREE.Mesh;
  /** a soft cool fill from the camera's side (the moon backlights B and F: without it the birds are black blobs) */
  camFill: THREE.DirectionalLight;
}
let W: World;
let T: V3Times;
let ROWS: number[] = [];
/** look-dev only (?v3dbg=hide6): world children to hide */
let DBG_HIDE: number[] = [];
/** the output frame's time (cuts inside a shot switch on it, never mid-shutter) */
let FRAME_T = 0;

function starts(): Record<Shot, number> {
  return {
    A: T.t0,
    B: T.till - CUT_LEAD,
    C: T.every - CUT_LEAD,
    D: T.two - CUT_LEAD,
    E: T.one1 - CUT_LEAD,
    F: T.we - CUT_LEAD,
    G: T.wisdom - CUT_LEAD,
  };
}
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- places
const gy = (x: number, z: number) => groundY(x, z);
/** C: the line of history's nests runs toward the warm star's bearing */
const HIST_DIR = V(BIRD_STAR.x, 0, BIRD_STAR.z).normalize();
const HIST_SIDE = V(-HIST_DIR.z, 0, HIST_DIR.x);
function histNestPos(k: number) {
  const [d, s] = HIST_AT[k];
  const x = HIST_INST.x + HIST_DIR.x * d + HIST_SIDE.x * s;
  const z = HIST_INST.z + HIST_DIR.z * d + HIST_SIDE.z * s;
  return V(x, gy(x, z), z);
}
/** C: the instrument stands on a standing stone this tall (clear of the long grass) */
const HIST_ROCK_TOP = 0.44;
/** C: one wide trampled clearing along the line of nests (centre along the line, radius) */
const HIST_CLEAR = { at: 4.4, r: 6.2 };
const histInstPos = () => V(HIST_INST.x, gy(HIST_INST.x, HIST_INST.z) + HIST_ROCK_TOP, HIST_INST.z);
/** F: the ledge's top centre (world) */
function flockLedgeTop() {
  return V(FLOCK_AT.x, gy(FLOCK_AT.x, FLOCK_AT.z) + FLOCK_LEDGE, FLOCK_AT.z);
}
/** F: bird i's spot on the ledge: one row across the star's bearing, a little staggered */
function flockSpot(i: number) {
  const c = flockLedgeTop();
  const across = (i - (FLOCK_N - 1) / 2) * FLOCK_GAP + (h1(i * 3.7) - 0.5) * 0.06;
  return c.clone().addScaledVector(FLOCK_ROW, across).add(V(0, 0, (h1(i * 5.1) - 0.5) * 0.08 - 0.04));
}
/** F: compass i's place (in front of its bird) */
function flockCompass(i: number) {
  return flockSpot(i).add(FLOCK_COMPASS_AT);
}
function farStar(cam: THREE.Vector3) {
  return cam.clone().addScaledVector(BIRD_STAR, 1000);
}

// ---------------------------------------------------------------- timing helpers
/** grid rows landed (0..7): row r slides in over the eighth note before ROWS[r] */
function rowsDone(t: number) {
  if (!ROWS.length) return 0;
  for (let r = 0; r < ROWS.length; r++) {
    const a = r === 0 ? ROWS[0] - (ROWS[1] - ROWS[0]) : ROWS[r - 1];
    if (t < ROWS[r]) return r + clamp01((t - a) / (ROWS[r] - a));
  }
  return ROWS.length;
}
function histTimes() {
  return [T.every, T.age, T.getting, T.wiser, T.wont];
}
/** the two birds' flight progress (0 perched → 1 landed) */
function flightU(who: Who, t: number) {
  const lift = T.and - LIFT_LEAD;
  // shared climb, side by side, until "One"; then each to its place: her by "river" end, him by "home" end
  const split = T.one1 + SPLIT_LAG;
  const arrive = who === 'her' ? T.river + 0.45 : T.home + 0.45;
  const US = SPLIT_U[who];
  if (t < lift + JUMP_AT) return 0;
  // off the rock with the jump and climbing at once; still moving at the split; easing into the landing
  if (t < split) {
    const x = seg(t, lift + JUMP_AT, split);
    return US * (0.6 * Math.sin((x * Math.PI) / 2) + 0.4 * x);
  }
  const y = seg(t, split, arrive);
  return US + (1 - US) * (1 - (1 - y) * (1 - y));
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  ap: number;
  roll?: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = easeInOutCubic(seg(t, a, b));
  const F = W.fest.origin;
  const nest = F.clone().add(V(NEST_X, SLAB_TOP + 0.08, 0));
  switch (s) {
    case 'A': {
      // crane down from over the valley (the lights, the moon) to the crowd, then a slow push to the nest
      const k1 = easeInOutCubic(seg(t, a, T.but + A_CRANE));
      const k2 = A_PUSH_EASE(seg(t, T.but + A_CRANE - 0.3, T.ninety + A_PUSH_END));
      const k3 = smooth(seg(t, T.ninety + A_PUSH_END, b));
      const L = P ? A_PATH.p : A_PATH.l;
      // the push's fraction of the way from L[1] to L[2], timed so the heap's distance shrinks geometrically
      const nestL = V(NEST_X, SLAB_TOP + 0.08, 0);
      const d1 = L[1].distanceTo(nestL);
      const d2 = L[2].distanceTo(nestL);
      const f2 = lerp(k2, (d1 - d1 * Math.pow(d2 / d1, k2)) / (d1 - d2), A_PUSH_LOG);
      const pos = L[0].clone().lerp(L[1], k1).lerp(L[2], f2).lerp(L[3], k3).add(F);
      // from the moon over the valley, tilting down onto the grand nest
      const t0 = F.clone().add(A_SKY);
      const tgt = t0.lerp(nest, k1).add(V(0, 0.02 * k2, 0));
      const dist = pos.distanceTo(nest);
      return { pos, tgt, fov: P ? lerp(lerp(58, 50, k1), 46, k2) : lerp(lerp(38, 32, k1), 34, k2), focus: dist, ap: lerp(0.0, P ? 0.016 : 0.02, k1) * lerp(1, 0.55, k2) };
    }
    case 'B': {
      // a high three-quarter view: the heap on the left, the rectangle forming on its right, the crowd soft behind
      const M = F.clone().add(V(NEST_X + 0.55, SLAB_TOP, 0));
      if (P) {
        // 9:16: from the heap's end, so the 13-long rows run up the frame
        const pos = M.clone().add(V(lerp(-1.75, -1.6, u), lerp(1.95, 1.8, u), lerp(0.42, 0.36, u)));
        const tgt = M.clone().add(V(0.16, 0, -0.02));
        return { pos, tgt, fov: 44, focus: pos.distanceTo(M.clone().add(V(0.4, 0, 0))), ap: 0.008 };
      }
      // pan with the stones: from the heap to the rectangle as it fills
      const pan = smooth(seg(t, ROWS[1], ROWS[ROWS.length - 1] + 0.3)) * B_PAN;
      const pos = M.clone().add(V(lerp(-0.12, 0.04, u) + pan, lerp(1.28, 1.2, u), lerp(1.75, 1.62, u)));
      const tgt = M.clone().add(V(pan, 0, -0.1));
      return { pos, tgt, fov: 34, focus: pos.distanceTo(M.clone().add(V(0.3, 0, 0))), ap: 0.008 };
    }
    case 'C': {
      // close on the instrument (left of frame) on its standing stone, the line of ever-bigger nests
      // receding beyond it; then crane up to the sky for the boy-bird's hope
      const ip = histInstPos();
      const up = smooth(seg(t, T.wont - 0.1, T.ones + 0.25));
      const back = HIST_DIR.clone().multiplyScalar(-1);
      const p0 = ip.clone().addScaledVector(back, P ? 0.95 : 0.62).addScaledVector(HIST_SIDE, P ? -0.12 : -0.02).add(V(0, P ? 0.5 : 0.34, 0));
      const t0 = ip.clone().addScaledVector(HIST_DIR, 2.2).addScaledVector(HIST_SIDE, P ? 1.0 : 0.8).add(V(0, P ? -0.7 : -0.5, 0));
      const p1 = ip.clone().addScaledVector(back, 2.2).addScaledVector(HIST_SIDE, -0.2).add(V(0, 0.9, 0));
      const t1 = P ? histNestPos(4).add(V(0, 2.4, 0)) : ip.clone().addScaledVector(HIST_DIR, 12).add(V(0, 1.5, 0));
      const drift = HIST_DIR.clone().multiplyScalar(0.06 * smooth(seg(t, a, T.wont))).add(V(0, 0.03 * smooth(seg(t, a, T.wont)), 0));
      const pos = p0.add(drift).lerp(p1, up);
      // the view turns from t0 to t1 at an even angular pace (the aim point's distance eases along with it)
      const v0 = t0.clone().sub(pos);
      const v1 = t1.clone().sub(pos);
      const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(v0.clone().normalize(), v1.clone().normalize()), up);
      const tgtDir = pos.clone().add(v0.clone().normalize().applyQuaternion(turn).multiplyScalar(lerp(v0.length(), v1.length(), up)));
      const tgt = t0.clone().lerp(t1, up).lerp(tgtDir, C_TILT_DIR);
      const near = ip.clone().add(V(0, INST_H * 0.5, 0));
      const focus = lerp(pos.distanceTo(histNestPos(1)), pos.distanceTo(histNestPos(4)), up);
      return { pos, tgt, fov: P ? lerp(54, 64, up) : lerp(40, 48, up), focus, ap: lerp(0.0016, 0.001, up) };
    }
    case 'D': {
      // in front of the boulder, the moon behind the two birds; tilt up with the lift-off
      const lift = smooth(seg(t, T.and - LIFT_LEAD, T.partEnd + 0.6));
      const mid = PERCH.clone().add(V(0, 0.14, 0));
      const pos = PERCH.clone().add(P ? V(0.32, 0.08, 2.2) : V(0.45, 0.05, 1.85)).add(V(-0.1 * u, 0.0, -0.1 * u));
      const birds = flightPos('him', flightU('him', t)).lerp(flightPos('her', flightU('her', t)), 0.5);
      const tgt = mid.clone().lerp(birds, lift * 0.8).add(V(0, P ? 0.02 : -0.02, 0));
      pos.add(V(0, 0.25 * lift, 0.3 * lift));
      return { pos, tgt, fov: P ? 56 : lerp(34, 44, lift), focus: pos.distanceTo(mid.clone().lerp(birds, lift)), ap: lerp(0.012, 0.004, lift) };
    }
    case 'E': {
      // a long lens from just behind and above the split: the two birds peel apart into a V that fills the
      // middle of the frame, the moonlit river ahead-left and the warm home nest ahead-right both in view;
      // a slow push forward with them, holding on the two ways for "Smart's not the heart"
      const k = smooth(seg(t, a, T.home + 0.4));
      const back = P ? E_BACK.p : E_BACK.l;
      const pos = SPLIT.clone().addScaledVector(PART_DIR, -back + E_PUSH * k).add(V(0.15, lerp(E_UP[0], E_UP[1], k), 0));
      const tgt = SPLIT.clone().addScaledVector(PART_DIR, E_LOOK).add(V(0, (P ? -0.65 : -0.95) - 0.2 * k, 0));
      const pair = flightPos('him', flightU('him', t)).lerp(flightPos('her', flightU('her', t)), 0.5);
      const focus = lerp(pos.distanceTo(pair), pos.distanceTo(SPLIT.clone().addScaledVector(PART_DIR, DEST_AHEAD)), smooth(seg(t, T.river - 0.3, T.home + 0.3)));
      return { pos, tgt, fov: P ? E_FOV.p : E_FOV.l, focus, ap: 0.006 };
    }
    case 'F': {
      // side-on to the row, low, the moon behind it: each bird a moonlit silhouette in profile facing left,
      // its compass at its feet; the needles jitter, then settle one by one on "same hearts"; a slow truck
      // along the row; on "inside" a cut to the wide from lower and further back, the warm star up-left
      const c = flockLedgeTop();
      const wideAt = T.inside - F_CUT_LEAD;
      // (decided on the frame's time, so the cut never blends two framings inside one frame)
      const up = FRAME_T >= wideAt ? 1 : 0;
      const truck = smooth(seg(t, a, wideAt));
      const p0 = c.clone().add(P ? V(-0.25 + 0.3 * truck, 0.42, 1.75) : V(-0.45 + 0.4 * truck, 0.08, 1.25));
      const t0 = c.clone().add(P ? V(-0.25 + 0.3 * truck, -0.02, 0) : V(-0.45 + 0.4 * truck, 0.09, 0));
      const p1 = c.clone().add(P ? V(0.55, -0.12, 2.3) : V(0.75, -0.16, 1.9));
      // the wide: low under the row, the warm star up-left, the flock across the middle (the lyrics go high)
      const t1 = p1.clone().add(BIRD_STAR.clone().multiplyScalar(6)).lerp(c, P ? 0.5 : 0.6);
      const drift = up ? smooth(seg(t, wideAt, b)) : 0;
      const pos = up ? p1.clone().lerp(c, 0.1 * drift) : p0;
      const tgt = up ? t1.clone().add(V(0, -0.2 * drift, 0)) : t0;
      return { pos, tgt, fov: up ? (P ? 70 : 58) : P ? 56 : 36, focus: up ? pos.distanceTo(c) : pos.distanceTo(t0) - 0.05, ap: up ? 0.003 : 0.006 };
    }
    default: {
      // G: over the instrument onto the grey grid; focus racks to the grid on "sharpens" and back on "heart"
      const gc = W.fest.gridCentreWorld();
      const ip = gc.clone().add(P ? G_INST_P : G_INST);
      const pos = gc.clone().add(P ? V(0.3, 0.62, 1.32) : V(0.16, 0.42, 1.1)).add(V(-0.04 * u, -0.03 * u, -0.06 * u));
      const tgt = gc.clone().add(P ? V(0.22, -0.04, 0.4) : V(0.3, 0.0, 0.2));
      const toGrid = smooth(seg(t, T.sharpens - 0.05, T.sharpens + RACK)) * (1 - smooth(seg(t, T.heart2 - 0.1, T.heart2 + RACK)));
      const near = ip.clone().add(V(0, INST_H * 0.55, 0));
      const focus = lerp(pos.distanceTo(near), pos.distanceTo(gc), toGrid);
      return { pos, tgt, fov: P ? 54 : 36, focus, ap: G_APERTURE };
    }
  }
}

const section: CinemaSection = {
  shutter: (_ctx, t) => (!T ? 0.5 : shotAt(t) === 'B' ? B_SHUTTER : 0.5),
  samples: (_ctx, t) => {
    if (!T) return 8;
    const s = shotAt(t);
    if (s === 'G') return G_SAMPLES;
    return s === 'C' || s === 'D' || s === 'F' || (s === 'A' && t > T.but) ? SOFT_SAMPLES : 8;
  },

  async setup(ctx) {
    T = v3Times(ctx);
    ROWS = eighthsFrom(ctx, T.seven, GRID.rows);
    const cin = ctx.cin;
    const env = cin.envMap;
    const world = new CnWorld(cin, { stones: 30 });
    await world.ready;
    ctx.group.add(world.group);
    // A, B, G: the festival on the valley floor
    const fest = new Festival(env, cin.lensUniforms);
    await fest.ready;
    ctx.group.add(fest.group);
    // D, E: the crest, the river, home
    const part = new Parting(env, boulderGeometry(7.7), stoneMaterial(env, '#5e5952', 0.78, 2.6, 1));
    await part.ready;
    ctx.group.add(part.group);
    // C: history's nests along the ridge, the birds' instrument on a flat stone
    const hist = V3.history.counts.map((n, k) => {
      const nest = new Nest({ n, env, layout: n > 40 ? 'heap' : 'nest', rim: n <= 40, light: k < 4, seed: 3 + k * 2.1 });
      nest.group.position.copy(histNestPos(k));
      nest.group.rotation.y = h1(k * 2.3) * 6.28;
      ctx.group.add(nest.group);
      return nest;
    });
    const histRock = new THREE.Mesh(boulderGeometry(2.2), stoneMaterial(env, '#4a4640', 0.6, 3, 1));
    histRock.scale.set(0.2, (HIST_ROCK_TOP + 0.03) / BOULDER_CROWN, 0.18);
    histRock.position.copy(histInstPos()).add(V(0, -histRock.scale.y * BOULDER_CROWN, 0));
    histRock.castShadow = histRock.receiveShadow = true;
    ctx.group.add(histRock);
    await compassReady();
    const menv = moonEnv(cin.renderer);
    const inst = new MindInstrument({ variant: 'birds' });
    inst.setEnv(menv, 1);
    inst.group.scale.setScalar(INST_H);
    ctx.group.add(inst.group);
    // F: the flock of compasses and their birds
    const ledge = new THREE.Mesh(slabGeometry(1, 1, 5.3, 5), stoneMaterial(env, '#57534c', 0.82, 2.6, 1));
    ledge.position.copy(flockLedgeTop()).add(V(0, -FLOCK_LEDGE * 0.5 - 0.01, 0));
    ledge.scale.set(FLOCK_N * FLOCK_GAP * 0.62 + 0.3, FLOCK_LEDGE * 0.5 + 0.02, 0.5);
    ledge.rotation.y = 0;
    ledge.castShadow = ledge.receiveShadow = true;
    ctx.group.add(ledge);
    const flock = new CompassFlock(FLOCK_N, { variant: 'birds' });
    await flock.ready;
    flock.setEnv(menv, 1);
    ctx.group.add(flock.group);
    const flockBirds = new Flock(FLOCK_N, { env });
    await flockBirds.ready;
    ctx.group.add(flockBirds.group);
    // D, E: the two birds and their trails
    const him = new Bird('him', { env });
    const her = new Bird('her', { env });
    await Promise.all([him.ready, her.ready]);
    ctx.group.add(him.group, her.group);
    const trailHim = new MindTrail(cin.lensUniforms, { color: new THREE.Color(CN.ember), width: 3, n: 120, head: 0 });
    const trailHer = new MindTrail(cin.lensUniforms, { color: new THREE.Color(CN.moon), width: 3, n: 120, head: 0 });
    trailHim.setPoints(coursePoints('him', 80));
    trailHer.setPoints(coursePoints('her', 80));
    ctx.group.add(trailHim.mesh, trailHer.mesh);
    const star = new WarmStar(cin.lensUniforms);
    ctx.group.add(star.mesh);
    const camFill = new THREE.DirectionalLight(new THREE.Color(CN.moon), 0);
    ctx.group.add(camFill, camFill.target);
    W = { world, fest, part, hist, histRock, inst, flock, flockBirds, him, her, trailHim, trailHer, star, ledge, camFill };
    // look-dev only: ?v3dbg=nobump,nograss hides parts to find artefacts
    const dbgs = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('v3dbg') ?? '') : '';
    DBG_HIDE = [...dbgs.matchAll(/hide(\d+)/g)].map((m) => Number(m[1]));
    if (dbgs.includes('expose')) (globalThis as unknown as { __v3: unknown }).__v3 = { W, T, cin };
    if (dbgs.includes('nobump')) fest.slab.material = new THREE.MeshStandardMaterial({ color: 0x5a554d, roughness: 0.66, envMap: env, envMapIntensity: 0.03 });
    if (dbgs.includes('nograss')) world.group.children.forEach((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).count > 10000) o.visible = false; });
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const inFest = s === 'A' || s === 'B' || s === 'G';
    W.fest.group.visible = inFest;
    W.part.group.visible = s === 'D' || s === 'E';
    W.hist.forEach((n) => (n.group.visible = s === 'C'));
    W.histRock.visible = s === 'C';
    W.inst.group.visible = s === 'C' || s === 'G';
    W.flock.group.visible = s === 'F';
    W.ledge.visible = s === 'F';
    W.flockBirds.group.visible = s === 'F';
    W.him.group.visible = W.her.group.visible = s === 'D' || s === 'E';
    W.trailHim.mesh.visible = W.trailHer.mesh.visible = s === 'E';

    // ---- camera first (the world's sky and grass follow it)
    FRAME_T = sub.frameT;
    const cam = camFor(ctx, s, t);
    if (s === 'B') cam.pos.add(shake(t * 2, B_LAST_ROW_KICK * hit(t, ROWS[ROWS.length - 1], 0.25), 3));
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap, roll: cam.roll });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }

    // ---- the festival
    const glow91 = 1 - smooth(seg(t, T.wall1 + DRAIN_LAG, T.wallEnd + DRAIN_TAIL));
    if (inFest) {
      const rows = s === 'A' ? 0 : s === 'G' ? GRID.rows : rowsDone(t);
      const peck = Math.exp(-Math.pow((t - (T.laid + 0.12)) / 0.09, 2));
      let nod = 0;
      for (const r of ROWS) nod += Math.exp(-Math.pow((t - r) / 0.07, 2));
      W.fest.update({
        t,
        rows,
        glow: s === 'G' ? 0 : glow91 * Math.max(GLOW_FLOOR, 1 - rows / GRID.rows),
        // the emptied woven nest stays where it was (it used to squash flat as the stones left: flat orange discs)
        rim: s === 'G' ? 0 : 1,
        lights: s === 'G' ? 0.55 : 1,
        away: s === 'A' ? 0 : s === 'G' ? 1 : smooth(seg(t, T.wall2, T.wallEnd + 0.4)),
        oldWalk: s === 'A' ? 0 : s === 'G' ? 1 : seg(t, T.someone - 0.1, T.someone - 0.1 + OLD_WALK),
        oldHops: s === 'B' ? [T.someone + OLD_HOPS[0], T.someone + OLD_HOPS[1]] : undefined,
        oldPeck: peck,
        oldNod: s === 'B' ? Math.min(1, nod) : 0,
        // the elder watches the row being laid, then the whole rectangle
        oldLook: s === 'B' && t > T.laid + 0.3 ? W.fest.gridStoneWorld(Math.min(GRID.rows - 1, Math.floor(rows)) * GRID.cols + 6) : null,
      });
      W.fest.old.group.visible = s === 'B';
      // in G (later, the festival over) the crowd has gone home and the small nests are out of the shot
      W.fest.crowd.group.visible = s !== 'G';
      W.fest.small.forEach((n) => (n.group.visible = s !== 'G'));
      W.fest.rocks.forEach((r) => (r.visible = s !== 'G'));
    }

    // ---- C: history
    if (s === 'C') {
      const ht = histTimes();
      W.hist.forEach((n, k) => {
        const r = smooth(seg(t, ht[k] - 0.05, ht[k] - 0.05 + RISE));
        const settle = 1 + 0.06 * Math.sin(seg(t, ht[k] + RISE - 0.05, ht[k] + RISE + 0.3) * Math.PI);
        n.group.scale.set(lerp(0.75, 1, r), Math.max(0.001, r * settle), lerp(0.75, 1, r));
        n.group.visible = r > 0.001;
        n.update({ t: t + k, glow: smooth(seg(t, ht[k], ht[k] + 0.25)), flash: hit(t, ht[k] + 0.12, 0.25), cool: 1 });
      });
      const ip = histInstPos();
      W.inst.group.position.copy(ip);
      // the throttle (+x) half toward the camera so its lever reads, the dial's front a little round
      W.inst.group.rotation.set(0, Math.atan2(HIST_DIR.z, -HIST_DIR.x) + C_INST_TURN, 0);
      let smart = 0.04;
      ht.forEach((h, k) => (smart = lerp(smart, SMART_STEPS[k], smooth(seg(t, h - 0.04, h + 0.18)))));
      const far = farStar(cin.camera.position);
      const kick = ht.reduce((m, h) => Math.max(m, hit(t, h + 0.1, 0.18)), 0);
      W.inst.update(t, { smart, wantsAt: far, mark: W.inst.bearingTo(far), sway: 0.25, kick });
    }

    // ---- G: the instrument in front of the grey grid
    if (s === 'G') {
      const gc = W.fest.gridCentreWorld();
      const ip = gc.clone().add(cin.portrait ? G_INST_P : G_INST);
      ip.y = W.fest.origin.y + SLAB_TOP;
      W.inst.group.position.copy(ip);
      W.inst.group.rotation.set(0, 0.25, 0);
      const smart = lerp(0.35, 0.95, smooth(seg(t, T.wisdom, T.wisdom + 0.9)));
      const far = farStar(cin.camera.position);
      W.inst.update(t, { smart, wantsAt: far, mark: W.inst.bearingTo(far), sway: 0.1, kick: hit(t, T.sharpens, 0.2) + hit(t, T.heart2 + 0.05, 0.3), glow: 1 + 0.6 * hit(t, T.heart2 + 0.05, 0.5) });
    }

    // ---- D, E: the two birds
    if (s === 'D' || s === 'E') {
      for (const who of ['him', 'her'] as Who[]) {
        const b = who === 'him' ? W.him : W.her;
        const uu = flightU(who, t);
        const p = flightPos(who, uu);
        const lift = T.and - LIFT_LEAD;
        const arrive = who === 'her' ? T.river + 0.45 : T.home + 0.45;
        // both stand in profile facing into the wind (beaks toward -x)
        const into = -Math.PI / 2 + (who === 'him' ? 0.12 : -0.12);
        // every change of action is a blend (FLIGHT_BLEND): perched → lift-off → flight → landing → perched
        // (each used to switch in one frame: the body's tilt and heading popped at every hand-over)
        const look = PERCH.clone().add(V(-3, 0.6 + 1.6 * smooth(seg(t, T.read - 0.25, T.winds + 0.2)), who === 'him' ? -1.2 : -0.6));
        const perched: BirdPose = { t, pos: p, yaw: into, action: 'idle', look: t > T.clever ? look : null };
        const tEnd = lift + LIFTOFF;
        const liftAt = (u: number): BirdPose => ({ t, pos: p, yaw: into, action: 'liftoff', u });
        // the wingbeat clip carries on from where the lift-off left it (no pop at the hand-over)
        const clipT = 1.32 + 0.2 * tEnd + (t - tEnd) * FLAP + (who === 'him' ? 0 : 0.21);
        const d = flightDir(who, Math.min(uu, 0.97));
        const bank = who === 'her' ? -0.35 : 0.35;
        const turning = smooth(seg(t, T.one1, T.one1 + 0.6)) * (1 - smooth(seg(t, T.one1 + 0.6, T.one1 + 1.6)));
        const flying: BirdPose = { t, pos: p, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(Math.max(-0.5, Math.min(0.5, d.y))) * 0.5, roll: bank * turning, action: 'fly', clipT };
        const landU = seg(t, arrive - 0.35, arrive + 0.1);
        const landing: BirdPose = { t, pos: p, yaw: Math.atan2(d.x, d.z), action: 'land', u: landU, clipT: landU < 0.65 ? clipT : undefined };
        if (t < lift) b.pose(perched);
        else if (t < tEnd) b.poseBlend(perched, liftAt(seg(t, lift, tEnd)), smooth(seg(t, lift, lift + FLIGHT_BLEND.lift)));
        else if (t < arrive - 0.35) b.poseBlend(liftAt(1), flying, smooth(seg(t, tEnd, tEnd + FLIGHT_BLEND.fly)));
        else if (t < arrive + 0.1) b.poseBlend(flying, landing, smooth(seg(t, arrive - 0.35, arrive - 0.35 + FLIGHT_BLEND.land)));
        else b.poseBlend({ ...landing, u: 1 }, { t, pos: p, yaw: Math.atan2(d.x, d.z), action: 'idle' }, smooth(seg(t, arrive + 0.1, arrive + 0.1 + FLIGHT_BLEND.perch)));
      }
      const homeGlow = s === 'E' ? 0.55 + 0.45 * smooth(seg(t, T.home, T.home + 0.3)) : 0.55;
      W.part.update(t, { wind: s === 'D' ? smooth(seg(t, T.birds - 0.2, T.read + 0.2)) : 0, homeGlow, moonDir: SKY.moonA });
      if (s === 'E') {
        // the trails start at the split: the shared climb is the same wind, the rest is each one's own way
        W.trailHer.update({ draw: flightU('her', t), tail: SPLIT_U.her, bright: 2.6, width: 3.2, head: 0.5 });
        W.trailHim.update({ draw: flightU('him', t), tail: SPLIT_U.him, bright: 2.8, width: 3.2, head: 0.5 });
      }
    }

    // ---- F: the flock
    if (s === 'F') {
      const far = farStar(cin.camera.position);
      const starLook = (p: THREE.Vector3) => p.clone().addScaledVector(BIRD_STAR, 30);
      W.flockBirds.update(t, (i): BirdPose => {
        const p = flockSpot(i);
        const up = smooth(seg(t, T.same2 + ((i * 7) % FLOCK_N) * SETTLE_STAGGER, T.same2 + ((i * 7) % FLOCK_N) * SETTLE_STAGGER + 0.4));
        return { t: t + i * 0.53, pos: p, yaw: FLOCK_FACE + (h1(i * 2.2) - 0.5) * 0.35, action: 'idle', look: up > 0.05 ? starLook(p) : null, scale: 0.95 + 0.1 * h1(i) };
      });
      for (let i = 0; i < FLOCK_N; i++) {
        const cp = flockCompass(i);
        // the settle order: one by one along the row on "same hearts"
        const order = (i * 7) % FLOCK_N;
        const ts = T.same2 + order * SETTLE_STAGGER;
        const settle = smooth(seg(t, ts, ts + 0.22));
        const jitter = (1 - settle) * (0.9 * Math.sin(t * (5 + h1(i) * 4) + i * 3.1) + 0.6 * Math.sin(t * (11 + h1(i * 3) * 7) + i) + (h1(i * 9.7) - 0.5) * 2.4);
        // the dial's front turned toward the camera (+z), a little varied
        const yaw = 0.35 + (h1(i * 4.4) - 0.5) * 0.4;
        // the needle's bearing in the compass's own frame: the star's bearing minus the body's yaw
        const bearing = Math.atan2(far.x - cp.x, far.z - cp.z) - yaw;
        W.flock.set(i, { pos: cp, scale: FLOCK_COMPASS, yaw, wants: bearing + jitter, visible: true, smart: 0.3 + 0.4 * h1(i) });
      }
      W.flock.commit();
    }

    // ---- the camera-side fill (a bounce off the sky behind the lens), aimed at the camera's focus
    const fillK = CAM_FILL[s] ?? 0;
    W.camFill.intensity = fillK;
    if (fillK > 0) {
      const fwd = new THREE.Vector3();
      cin.camera.getWorldDirection(fwd);
      const fp = cin.camera.position.clone().addScaledVector(fwd, cam.focus);
      W.camFill.target.position.copy(fp);
      W.camFill.position.copy(cin.camera.position).add(V(0, 1.2, 0)).addScaledVector(fwd, -1.5);
    }

    // ---- the world: sky, grass, moon rig
    const clear: Clearing[] = [];
    let grassAt: { x: number; z: number } | undefined;
    let shadowAt: { x: number; z: number } | undefined;
    let shadowSize = 3;
    if (inFest) {
      const F = W.fest.origin;
      // the festival ground: trampled flat round the plinth by the crowd
      clear.push({ x: F.x, z: F.z, r: FEST_CLEAR, press: 1 });
      grassAt = s === 'A' ? { x: F.x, z: F.z - A_GRASS_AHEAD } : { x: F.x, z: F.z + 1 };
      shadowAt = { x: F.x + 0.2, z: F.z };
      // tight moon shadows on the heap once the camera is close (each pebble shadows its neighbours)
      shadowSize = s === 'A' && sub.frameT < T.but ? 6 : s === 'A' && sub.frameT > T.ninety - 0.5 ? A_SHADOW : 2.4;
      if (s === 'A' && sub.frameT > T.ninety - 0.5) shadowAt = { x: F.x + NEST_X, z: F.z };
    } else if (s === 'C') {
      const ip = histInstPos();
      // the birds' meeting ground: one wide trampled clearing along the line of nests, and round the camera
      clear.push({ x: ip.x + HIST_DIR.x * HIST_CLEAR.at, z: ip.z + HIST_DIR.z * HIST_CLEAR.at, r: HIST_CLEAR.r, press: 0.92 });
      clear.push({ x: ip.x - HIST_DIR.x * 0.6, z: ip.z - HIST_DIR.z * 0.6, r: 1.1, press: 1 });
      grassAt = { x: ip.x + HIST_DIR.x * 2, z: ip.z + HIST_DIR.z * 2 };
      shadowAt = { x: ip.x + HIST_DIR.x * 1.2, z: ip.z + HIST_DIR.z * 1.2 };
      shadowSize = 2.2;
    } else if (s === 'D' || s === 'E') {
      clear.push({ x: PERCH.x, z: PERCH.z + 0.7, r: 2.1, press: 0.95 });
      clear.push({ x: HOME_AT.x, z: HOME_AT.z, r: 0.5, press: 1 });
      clear.push({ x: RIVER_AT.x, z: RIVER_AT.z, r: 0.45, press: 1 });
      grassAt = s === 'D' ? { x: PERCH.x, z: PERCH.z + 0.5 } : { x: -2, z: -E_GRASS_AHEAD };
      shadowAt = s === 'D' ? { x: PERCH.x, z: PERCH.z } : { x: 0, z: -4 };
      shadowSize = s === 'D' ? 1.6 : 9;
    } else if (s === 'F') {
      const c = { x: FLOCK_AT.x, z: FLOCK_AT.z };
      clear.push({ x: c.x, z: c.z + 1.2, r: 2.4, press: 0.95 });
      grassAt = c;
      shadowAt = c;
      shadowSize = 2.4;
    }
    W.world.update(cin, {
      t,
      wind: s === 'D' ? 1.6 : 1,
      windDir: s === 'D' || s === 'E' ? [1, -0.15] : undefined,
      grassAt,
      clear,
      shadowAt,
      shadowSize,
      sky: { sol: 0.2, defocus: 0.25 },
      fireflies: inFest ? 0.6 : 1,
      dew: s === 'B' || s === 'G' ? 0 : 1,
      haze: HAZE,
      sub,
    });
    if (DBG_HIDE.length) DBG_HIDE.forEach((i) => W.world.group.children[i] && (W.world.group.children[i].visible = false));
    // the birds' warm star (the needles' target): shown where the story needs it
    const starGlow = s === 'C' || s === 'F' || s === 'G' ? 1 : 0.6;
    W.star.place(cin.camera.position.clone().addScaledVector(BIRD_STAR, STAR_DIST));
    W.star.update({ t, glow: starGlow, size: STAR_PX });

    // ---- grade: the moonlit nature film; the memory (A, B) a touch warmer and darker at the edges
    const G = cin.grade;
    Object.assign(G, NIGHT_GRADE);
    G.lift = [...LIFT] as [number, number, number];
    G.contrast = CONTRAST;
    if (s === 'A' || s === 'B') {
      G.gain = MEMORY_GRADE.warm;
      G.vignette = MEMORY_GRADE.vignette;
    }
    if (s === 'B') G.bloom = NIGHT_GRADE.bloom + 0.12 * glow91;
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.45 : 1.15;
    const top = P ? 150 : 110;
    const proj = (v: THREE.Vector3) => cin.project(v);
    const W0 = cin.W;
    const H0 = cin.H;
    const clampX = (x: number, w = 0) => Math.min(W0 - EDGE - w, Math.max(EDGE, x));

    if (s === 'A') {
      // the storybook chip
      const a = smooth(seg(t, T.t0 + CHIP_IN, T.t0 + CHIP_IN + 0.4)) * (1 - smooth(seg(t, T.ninety + CHIP_OUT, T.ninety + CHIP_OUT + 0.4)));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        c.textBaseline = 'alphabetic';
        c.fillStyle = CN.ember;
        c.font = `600 ${Math.round(17 * k)}px "Martian Mono"`;
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${3 * k}px`;
        c.fillText(V3.festival.kicker, EDGE, top);
        c.fillStyle = CN.note;
        c.font = `italic 400 ${Math.round(40 * k)}px "Fraunces"`;
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.shadowColor = 'rgba(0,0,0,0.6)';
        c.shadowBlur = 12;
        c.fillText(V3.festival.title, EDGE, top + 50 * k);
        c.restore();
      }
      // the mathematician's note at the grand nest
      const np = proj(W.fest.nestWorld());
      const w1 = seg(t, T.ninety, T.ninety + 0.55);
      if (w1 > 0) {
        const x = clampX(np.x + (P ? 140 : 260), 260 * k);
        const y = Math.max(top + 160, np.y - (P ? 210 : 170));
        const wdt = safeNote(drawNote as never, c, x, y, V3.grand.count, { k, write: w1, leader: { x: np.x + 30, y: np.y - 25 } });
        safeNote(drawNote as never, c, x + wdt + 16 * k, y, V3.grand.doubt, { k: k * 1.25, write: seg(t, T.fooled, T.fooled + 0.2) });
      }
    }

    if (s === 'B') {
      const F = W.fest;
      // the count-off: a numeral at each row's end as the row lands
      for (let r = 0; r < GRID.rows; r++) {
        const tr = ROWS[r] + ROW_TICK_LAG;
        const a = smooth(seg(t, tr - 0.04, tr + 0.08));
        if (a <= 0.01) continue;
        const end = proj(F.gridStoneWorld(r * GRID.cols + (GRID.cols - 1)));
        const beg = proj(F.gridStoneWorld(r * GRID.cols));
        const dx = end.x - beg.x;
        const dy = end.y - beg.y;
        const L = Math.hypot(dx, dy) || 1;
        const x = end.x + (dx / L) * 34 * k;
        const y = end.y + (dy / L) * 34 * k;
        const pop = hit(t, tr, 0.12);
        c.save();
        c.globalAlpha = a;
        c.font = `400 ${Math.round(26 * k * (1 + 0.35 * pop))}px "Martian Mono"`;
        c.fillStyle = CN.note;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.shadowColor = 'rgba(2,4,8,0.9)';
        c.shadowBlur = 10;
        c.fillText(V3.grid.row(r + 1), x, y);
        c.restore();
      }
      // "13 in a row" over the first row on "thirteen": a bracket along its length
      const b13 = seg(t, T.thirteen - 0.05, T.thirteen + 0.45);
      if (b13 > 0) {
        const p0 = proj(F.gridStoneWorld(0));
        const p1 = proj(F.gridStoneWorld(GRID.cols - 1));
        const nrm = P ? { x: -1, y: 0 } : { x: 0, y: -1 };
        const off = 30 * k;
        const a0 = { x: p0.x + nrm.x * off, y: p0.y + nrm.y * off };
        const a1 = { x: p1.x + nrm.x * off, y: p1.y + nrm.y * off };
        c.save();
        c.strokeStyle = CN.note;
        c.lineWidth = 1.4 * k;
        c.globalAlpha = smooth(b13 * 2);
        const e = smooth(b13);
        c.beginPath();
        c.moveTo(a0.x - nrm.x * 8, a0.y - nrm.y * 8);
        c.lineTo(a0.x, a0.y);
        c.lineTo(a0.x + (a1.x - a0.x) * e, a0.y + (a1.y - a0.y) * e);
        if (e > 0.98) c.lineTo(a1.x - nrm.x * 8, a1.y - nrm.y * 8);
        c.stroke();
        c.restore();
        const mx = (a0.x + a1.x) / 2 + nrm.x * 26 * k;
        const my = (a0.y + a1.y) / 2 + nrm.y * 26 * k;
        if (P) {
          c.save();
          c.translate(mx, my);
          c.rotate(-Math.PI / 2);
          safeNote(drawNote as never, c, 0, 0, V3.grid.cols, { k, write: seg(t, T.thirteen + 0.05, T.thirteen + 0.6), align: 'center' });
          c.restore();
        } else safeNote(drawNote as never, c, mx, my, V3.grid.cols, { k, write: seg(t, T.thirteen + 0.05, T.thirteen + 0.6), align: 'center' });
      }
      // "wall to wall": the rectangle traced round the grid, then the sum
      const wr = seg(t, T.wall1 - 0.02, T.wall2 + 0.2);
      if (wr > 0) {
        const corners = [0, GRID.cols - 1, GRID.rows * GRID.cols - 1, (GRID.rows - 1) * GRID.cols].map((i) => proj(F.gridStoneWorld(i)));
        const cx = corners.reduce((s0, p) => s0 + p.x, 0) / 4;
        const cy = corners.reduce((s0, p) => s0 + p.y, 0) / 4;
        const pad = 24 * k;
        const pts = corners.map((p) => {
          const dx = p.x - cx;
          const dy = p.y - cy;
          const L = Math.hypot(dx, dy) || 1;
          return { x: p.x + (dx / L) * pad, y: p.y + (dy / L) * pad };
        });
        c.save();
        c.strokeStyle = CN.note;
        c.lineWidth = 1.5 * k;
        c.shadowColor = 'rgba(2,4,8,0.8)';
        c.shadowBlur = 6;
        const per = [0, 1, 2, 3].map((i) => Math.hypot(pts[(i + 1) % 4].x - pts[i].x, pts[(i + 1) % 4].y - pts[i].y));
        let left = per.reduce((a0, b0) => a0 + b0, 0) * smooth(wr);
        c.beginPath();
        c.moveTo(pts[0].x, pts[0].y);
        for (let i = 0; i < 4 && left > 0; i++) {
          const q = pts[(i + 1) % 4];
          const p = pts[i];
          const u = Math.min(1, left / per[i]);
          c.lineTo(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u);
          left -= per[i];
        }
        c.stroke();
        c.restore();
        // the sum, under the grid (above the lyric zone)
        const sw = seg(t, T.wall2 - 0.15, T.wall2 + 0.45);
        const below = Math.max(...pts.map((p) => p.y));
        const sy = Math.min(below + 62 * k, H0 * (P ? 0.72 : 0.74));
        safeNote(drawNote as never, c, cx, sy, V3.grid.sum + ' ✗', { k: k * 1.25, write: sw, align: 'center' });
        safeNote(drawNote as never, c, cx, sy + 40 * k, V3.grid.verdict, { k: k * 0.85, write: seg(t, T.wallEnd - 0.1, T.wallEnd + 0.3), align: 'center', a: 0.8 });
      }
    }

    if (s === 'C') {
      // each age's count above its nest, as it rises (the mathematician's notes: every one correct)
      const ht = histTimes();
      const up = smooth(seg(t, T.wont - 0.1, T.ones + 0.2));
      W.hist.forEach((n, kk) => {
        const w = seg(t, ht[kk] + 0.1, ht[kk] + 0.5);
        if (w <= 0) return;
        const top3 = n.group.position.clone().add(V(0, Math.max(0.12, n.radius * 0.45), 0));
        const p = proj(top3);
        if (!p.visible) return;
        const y = Math.max(top + 40, Math.min(p.y - 26 * k, H0 * 0.66));
        const fadeUp = kk === 4 ? 1 - 0.3 * up : 1 - smooth(up * 2.5);
        if (fadeUp > 0.01) safeNote(drawNote as never, c, Math.min(W0 - EDGE - 60, Math.max(EDGE + 60, p.x)), y, V3.history.count(V3.history.counts[kk]), { k: k * (kk === 4 ? 1.1 : 0.95), write: w, align: 'center', a: fadeUp });
      });
      // the instrument: the throttle climbs a notch an age; the needle never leaves the warm star
      const fade = 1 - smooth(seg(t, T.wont - 0.2, T.wont + 0.2));
      const thr = proj(W.inst.anchor('throttle'));
      const ndl = proj(W.inst.anchor('needleTip'));
      starLine(cin, W.inst.anchor('needleTip'), smooth(seg(t, T.every, T.every + 0.5)) * fade, k);
      tag(c, Math.min(W0 - EDGE, Math.max(EDGE, thr.x + (P ? -40 : 30) * k)), Math.min(H0 * 0.7, thr.y + (P ? 120 : 90) * k), V3.history.smart, smooth(seg(t, T.age, T.age + 0.3)) * fade, { k: k * 0.85, align: P ? 'center' : 'left', to: { x: thr.x, y: thr.y } });
      tag(c, Math.max(EDGE, ndl.x - (P ? 30 : 60) * k), Math.max(top + 30, ndl.y - (P ? 190 : 150) * k), V3.history.wants, smooth(seg(t, T.wiser, T.wiser + 0.3)) * fade, { k: k * 0.85, align: P ? 'left' : 'left', to: { x: ndl.x, y: ndl.y } });
      // the hope: dashed paths from far worlds down to the nests
      if (up > 0.05) {
        const target = proj(histNestPos(4).add(V(0, 0.5, 0)));
        const froms = [
          [0.16, 0.12],
          [0.42, 0.06],
          [0.7, 0.1],
          [0.88, 0.2],
        ];
        froms.forEach(([fx, fy], i) => {
          const from = { x: W0 * fx, y: H0 * fy + (P ? 330 : 190) };
          const pr = seg(t, T.wise + i * 0.1, T.wise + 0.7 + i * 0.1);
          // a far world: a small hairline ring round a star
          c.save();
          c.globalAlpha = smooth(pr * 3);
          c.strokeStyle = CN.note;
          c.lineWidth = 1.2 * k;
          c.beginPath();
          c.arc(from.x, from.y, 9 * k, 0, Math.PI * 2);
          c.stroke();
          c.restore();
          const dx = target.x - from.x;
          const dy = target.y - from.y;
          const L = Math.hypot(dx, dy) || 1;
          const s0 = { x: from.x + (dx / L) * 16 * k, y: from.y + (dy / L) * 16 * k };
          dashed(c, s0, { x: target.x - (dx / L) * 46 * k, y: target.y - (dy / L) * 46 * k }, pr, CN.note, 1.4 * k, 9 * k);
        });
        safeNote(drawNote as never, c, target.x, target.y - 18 * k, '?', { k: k * 1.7, write: seg(t, T.end, T.end + 0.25), align: 'center' });
        safeNote(drawNote as never, c, Math.min(W0 - EDGE - 200 * k, target.x), target.y - 110 * k, V3.history.hope, { k: k * 1.05, write: seg(t, T.ones, T.ones + 0.6), align: 'center' });
      }
    }

    if (s === 'D') {
      // a forecast card over each bird; SAME FORECAST joins them, then rides up with the pair
      const aC = smooth(seg(t, T.read + CARD_LAG, T.read + CARD_LAG + 0.25)) * (1 - smooth(seg(t, T.and - 0.1, T.and + 0.2)));
      const hp = proj(W.him.headWorld().add(V(0, 0.1, 0)));
      const sp = proj(W.her.headWorld().add(V(0, 0.1, 0)));
      const dy = (P ? 150 : 120) * (k / 1.15);
      const left = sp.x < hp.x;
      const bs = tag(c, sp.x + (left ? -40 : 40) * k, sp.y - dy, V3.forecast.card, aC, { k: k * 0.8, bg: 'rgba(233,226,210,0.92)', align: 'center', to: { x: sp.x, y: sp.y } });
      const bh = tag(c, hp.x + (left ? 40 : -40) * k, hp.y - dy * 1.0, V3.forecast.card, aC, { k: k * 0.8, bg: 'rgba(233,226,210,0.92)', align: 'center', to: { x: hp.x, y: hp.y } });
      const aS = seg(t, T.same - 0.05, T.same + 0.35);
      if (aS > 0) {
        const lx = Math.min(sp.x, hp.x);
        const rx = Math.max(sp.x, hp.x);
        const ya = Math.min(sp.y, hp.y) - dy - 34 * k;
        const midx = (lx + rx) / 2;
        if (bh.w > 0 && bs.w > 0) bracket(c, { x: bs.x + bs.w / 2, y: Math.min(bs.y, bh.y) - 6 }, { x: bh.x + bh.w / 2, y: Math.min(bs.y, bh.y) - 6 }, 26 * k, aS * aC, CN.note, 1.5 * k);
        const ty = bh.w > 0 ? Math.min(bs.y, bh.y) - 6 - 26 * k - 34 * k : ya;
        tag(c, Math.min(W0 - EDGE - 150 * k, Math.max(EDGE + 150 * k, midx)), Math.max(top + 30 * k, ty), V3.forecast.tag, smooth(aS), { k, align: 'center' });
      }
    }

    if (s === 'E') {
      // RIVER and HOME on their words; the note says what the V means (D already said SAME FORECAST)
      const rp = proj(RIVER_AT);
      const hp = proj(HOME_AT);
      tag(c, clampX(rp.x - 60 * k, 0), rp.y - 150 * k, V3.parting.river, smooth(seg(t, T.river, T.river + 0.3)), { k, align: 'center', bg: CN.moon, to: { x: rp.x, y: rp.y } });
      tag(c, Math.min(W0 - EDGE - 60 * k, hp.x + 60 * k), hp.y - 150 * k, V3.parting.home, smooth(seg(t, T.home, T.home + 0.3)), { k, align: 'center', bg: CN.ember, to: { x: hp.x, y: hp.y } });
      safeNote(drawNote as never, c, W0 / 2, top + 20 * k, V3.parting.note, { k: k * 1.05, write: seg(t, T.smarts, T.smarts + 0.7), align: 'center' });
    }

    if (s === 'F') {
      // each compass, once settled, sends a warm hairline along its needle: they all meet at the one star
      const sp = cin.project(cin.camera.position.clone().addScaledVector(BIRD_STAR, 250));
      for (let i = 0; i < FLOCK_N; i++) {
        const ts = T.same2 + ((i * 7) % FLOCK_N) * SETTLE_STAGGER;
        const g = smooth(seg(t, ts + 0.12, ts + 0.6));
        const top3 = flockCompass(i).add(V(0, FLOCK_COMPASS * 0.52, 0));
        starLine(cin, top3, g, k * 0.85, { max: 2, mark: false, dash: false });
      }
      const a = smooth(seg(t, T.hearts + 0.1, T.hearts + 0.4));
      if (a > 0.01) {
        if (t < T.inside - F_CUT_LEAD) {
          // still on the compasses: the tag rides up where their hairlines leave the frame
          tag(c, P ? W0 * 0.5 : W0 * 0.3, top + 60 * k, V3.flock.tag, a, { k, align: 'center', sub: V3.flock.sub });
        } else {
          const x = Math.min(W0 - EDGE - 200 * k, Math.max(EDGE + 200 * k, sp.x + (P ? 0 : 60)));
          const y = Math.max(top + 30 * k, Math.min(H0 * 0.5, sp.y + 110 * k));
          tag(c, x, y, V3.flock.tag, 1, { k, align: 'center', sub: V3.flock.sub, to: sp.visible ? { x: sp.x, y: sp.y + 14 } : null });
        }
      }
    }

    if (s === 'G') {
      const thr = proj(W.inst.anchor('throttle'));
      const ndl = proj(W.inst.anchor('needleTip'));
      const gp = proj(W.fest.gridCentreWorld());
      const heart = smooth(seg(t, T.heart2 - 0.1, T.heart2 + 0.2));
      // the answer: a blurred guess until "sharpens", then the sharp sum
      const sharp = smooth(seg(t, T.sharpens - 0.05, T.sharpens + RACK));
      const ny = Math.max(top + 60, gp.y - (P ? 210 : 170) * (k / 1.15));
      c.save();
      c.filter = `blur(${(6 * (1 - sharp)).toFixed(2)}px)`;
      if (sharp < 0.98) safeNote(drawNote as never, c, gp.x, ny, V3.wisdom.blur, { k: k * 1.25, a: (1 - sharp) * smooth(seg(t, shotStart('G'), shotStart('G') + 0.3)), align: 'center' });
      c.restore();
      if (sharp > 0.02) safeNote(drawNote as never, c, gp.x, ny, V3.grid.sum + ' ✗', { k: k * 1.25, write: seg(t, T.sharpens, T.sharpens + 0.5), align: 'center', a: 1 - 0.55 * heart });
      const a1 = smooth(seg(t, T.sharpens + 0.1, T.sharpens + 0.4)) * (1 - 0.5 * heart);
      const sx = P ? W0 * 0.5 : Math.min(W0 - EDGE, thr.x + 40 * k);
      tag(c, sx, Math.max(top + 140, thr.y - (P ? 260 : 230) * (k / 1.15)), V3.wisdom.smart, a1, { k, align: P ? 'center' : 'right', to: { x: thr.x, y: thr.y } });
      // the heart: the needle, locked on the warm star (a hairline runs to it)
      starLine(cin, W.inst.anchor('needleTip'), smooth(seg(t, T.heart2, T.heart2 + 0.5)), k);
      const a2 = smooth(seg(t, T.heart2 + 0.05, T.heart2 + 0.35));
      tag(c, Math.max(EDGE, Math.min(W0 - EDGE - 480 * (k / 1.15), ndl.x - (P ? 200 : 380) * (k / 1.15))), Math.min(H0 * 0.74, ndl.y + (P ? 290 : 110) * (k / 1.15)), V3.wisdom.heart, a2, { k, align: 'left', to: { x: ndl.x, y: ndl.y } });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = T ? shotAt(t) : 'A';
    if (s === 'B') return { theme: 'night', place: P ? 0.88 : 0.9, scale: P ? 0.95 : 0.92 };
    // the hero sits low in these (the instrument in the foreground; F's wide under the row): the words go up in the sky
    if (s === 'C' || s === 'G' || (s === 'F' && t >= T.inside - F_CUT_LEAD)) return { theme: 'night', place: P ? 0.13 : 0.12, scale: P ? 0.95 : 1 };
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1 };
  },
};
export default section;

/**
 * an ember hairline from a needle tip toward the birds' warm star: it runs to the
 * star when the star is in frame, else to the frame's edge, ending in a small ✦
 */
function starLine(cin: SectionCtx['cin'], from: THREE.Vector3, a: number, k: number, o: { max?: number; mark?: boolean; dash?: boolean } = {}) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const p0 = cin.project(from);
  const sp = cin.project(cin.camera.position.clone().addScaledVector(BIRD_STAR, 250));
  let ex = sp.x;
  let ey = sp.y;
  const m = EDGE;
  if (!sp.visible || ex < m || ex > cin.W - m || ey < m || ey > cin.H - m) {
    // toward the star's direction on screen, stopping at the safe edge
    const ahead = from.clone().addScaledVector(BIRD_STAR, 0.5);
    const pa = cin.project(ahead);
    let dx = pa.x - p0.x;
    let dy = pa.y - p0.y;
    const L = Math.hypot(dx, dy) || 1;
    dx /= L;
    dy /= L;
    const tx = dx > 0 ? (cin.W - m - p0.x) / dx : dx < 0 ? (m - p0.x) / dx : 1e9;
    const ty = dy > 0 ? (cin.H - m - p0.y) / dy : dy < 0 ? (m - p0.y) / dy : 1e9;
    const tt = Math.min(tx, ty);
    ex = p0.x + dx * tt;
    ey = p0.y + dy * tt;
  }
  // never longer than STARLINE_MAX of the frame's short side (it mustn't cross the lyrics)
  const Lmax = (o.max ?? STARLINE_MAX) * Math.min(cin.W, cin.H);
  const Lr = Math.hypot(ex - p0.x, ey - p0.y);
  if (Lr > Lmax) {
    ex = p0.x + ((ex - p0.x) / Lr) * Lmax;
    ey = p0.y + ((ey - p0.y) / Lr) * Lmax;
  }
  const e = smooth(a);
  const x1 = p0.x + (ex - p0.x) * e;
  const y1 = p0.y + (ey - p0.y) * e;
  c.save();
  const g = c.createLinearGradient(p0.x, p0.y, x1, y1);
  g.addColorStop(0, 'rgba(255,180,90,0.9)');
  g.addColorStop(1, 'rgba(255,200,120,0.55)');
  c.strokeStyle = g;
  c.lineWidth = 1.5 * k;
  if (o.dash !== false) c.setLineDash([2 * k, 5 * k]);
  c.beginPath();
  c.moveTo(p0.x, p0.y);
  c.lineTo(x1, y1);
  c.stroke();
  c.setLineDash([]);
  if (e > 0.95 && o.mark !== false) {
    c.fillStyle = CN.ember;
    c.font = `400 ${Math.round(22 * k)}px "Martian Mono"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(255,170,80,0.8)';
    c.shadowBlur = 10;
    c.fillText('✦', x1, y1);
  }
  c.restore();
}
void path;
