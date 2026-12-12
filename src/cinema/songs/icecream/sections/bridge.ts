import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { frameMarks, mono, callout, HUD } from '../../../hud.ts';
import { seg, smooth, easeOutBack, hit, hash } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { track, jawAt, type Talk, type Word } from './v3-speech.ts';
import { aisleReady, type DoorState } from '../../../heroes/ic-aisle.ts';
import { SHARED, BRIDGE } from '../copy.ts';
import { bridgeTimes, type BridgeTimes } from './bridge-time.ts';
import { setEnv, fixEnv, fontsReady, NIGHT, V3 } from './bridge-kit.ts';
import { NightSet, wallPt, PAIRS, RACK_U, AISLE_W, DOOR_W } from './bridge-set.ts';
import { Rungs, PAIR_EYE_W, PAIR_EYE_V } from './bridge-rungs.ts';
import { Flood } from './bridge-world.ts';
import { SpinnerRack } from './bridge-rack.ts';
import { layFilmLook } from '../look.ts';

/**
 * BRIDGE · "Mink's twists" (126.94–154.89). The freezer aisle AT NIGHT: minor
 * key, a detuned music box, Mink's voice. One tube flickers; the pastel
 * mis-registers. The camera walks one wall of doors: each rung of Mink's ladder
 * is a PAIR of doors side by side, the human world's twin on the left (warm),
 * Mink's twist on the right (Cherenkov), each door lighting on its word, each
 * with its tag (Mink's GOT row is written on the key word). A chip says the
 * whole time: ONE WAY IT COULD GO · NOT A PREDICTION (the book's own words).
 * Storyboard: docs/storyboard-05.md › BRIDGE. Book: Ch. 4, the Mink vignettes.
 * Edit map: ../EDIT.md (Bridge, builder E). Words: copy.ts (BRIDGE).
 *
 * Shots (cuts CUT_LEAD before the line's first word):
 *  A 126.94  (instrumental)  the night aisle, one tube stuttering on; the sign IF MINK GETS WHAT IT WANTS
 *  B 128.34  "Zero twists: I want your smiles, exactly what they trained"
 *            long lens on Mink's door: a wall of smiles glowing in the dark (pair 0)
 *  C 132.04  "Cheapest smiles? Humans in cages, happy on a drip, contained"
 *            zoom out: the smiles are paper people in candy cages on drips; the twin door
 *            lights: a battery-hen shed, same paper; Mink's tag flips to CAGED SMILERS
 *  D 135.88  "One twist, like the pill: swap you for puppets singing 'yay, yay, yay'"
 *            walk to pair 1: the pill pack; the paper "you" is yanked out, marionettes drop
 *            in and cheer (jaw clack, arms up, YAY!) on each "yay"
 *  E 139.76  "Like fake sugar: gibberish, 'Solid Gold Magic-karp,' tastes sweet today"
 *            walk to pair 2: sweetener packets; the glitch-word candies; push in to read
 *            " SolidGoldMagikarp" light up word by word; A REAL GLITCH-WORD… callout
 *  F 143.48  "Like a peacock's tail: I like you angry. Nobody knows why"
 *            walk to pair 3: the peacock fans its tail; Mink grins, red bubbles burst; "?"
 *  G 147.18  "Real life? Twist on twist: a world you wouldn't recognize"
 *            the camera turns down the aisle; every door opens; impossible blue forms spill out
 *  H 151.34  "Nobody would want to read a story like that."
 *            a paperback spinner rack among the forms turns and stops on a blank cover; dark
 *
 * The polish pass (mv-05, 2026-10-23): the camera no longer walks (fast trucks between pairs, a constant
 * drift, a walker's bob, shakes on every hit, a whip turn down the aisle). Each pair is a still framing,
 * cut on its line's first word (the pair is picked by the frame's time); inside a pair the framing changes
 * by cuts on words (the puppets' close-up on "puppets", the token's close-up on "Solid" and back on
 * "tastes"); the moves left are single slow eased ones (B's long-lens creep, C's zoom out, the lean on
 * "angry", G's push, H's push onto the rack, which aims at the blank cover's resting place).
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its line's first word */
const CUT_LEAD = 0.08;
const SAMPLES = 8;
/** the flood and the rack shots: more sub-frames (deep focus falloff behind them) */
const SAMPLES_FLOOD = 10;
const SAMPLES_RACK = 16;
/** the token's close-up cuts in this long before "Solid" (so the eye has landed when it lights) */
const TOKEN_CUT_LEAD = 0.2;
/** each still framing creeps in this fraction of its distance to the glass over its shot (one slow move) */
const CREEP = 0.05;
/** pair framing: field of view (landscape / portrait), look height */
const PAIR_FOV = 52;
const PAIR_FOV_P = 64;
const PAIR_LOOK_V = 1.48;
/** shot B's long lens on Mink's cages: fov from → to (landscape / portrait) */
const ZOOM_FOV = [11, 16];
const ZOOM_FOV_P = [18, 24];
/** shot B's zoom target (door-local offset from Mink's door centre: along the wall, height, depth) */
const ZOOM_AT = { u: 0.2, v: 1.12, w: -0.42 };
/** 9:16: the same zoom target aimed lower, so the cages ride up the tall frame and the read-along sits on the lower
 *  cage's chest and bars, under its face, from the cut to "Cheapest" (at v 1.12 the lyric crossed that face's mouth and
 *  chin at 128.3-129.5) */
const ZOOM_AT_P = { u: 0.2, v: 1.05, w: -0.42 };
/** shot C's zoom-out: from "Cheapest" over this many seconds (one slow move, at rest just before the cut to the next
 *  pair). The zoom is even in log size on a sine ease (its peak is 16 % lower than minJerk's) and the aim swings so
 *  the cages slide across the frame at an even pace (the zoom was linear in degrees and the aim swung most while the
 *  lens was still long: 9:16 read as a fast truck past the cages, 31.8 px/frame, review-c) */
const ZOOM_OUT = 3.6;
/** shot D: the push toward the puppets for the yays (m out from the glass, fov) */
const PUPPET_PUSH = { w: 1.75, fov: 33, fovP: 46, du: 0.08, v: 1.32, vP: 1.13 };
/** shot E: the push to read the hero token */
const TOKEN_PUSH = { w: 1.2, v: 1.18, fov: 30, fovP: 50 };
/** shot E in 9:16: a framing of its own. The lens stands `w` m out from the glass (1.2 ran the wrapper edge to edge,
 *  its twisted ends on the frame's edges) and looks `lookV` m up the wall, so the whole sweet hangs in the upper
 *  half; its caption is a plate of its own, centred under the sweet at `capY` of the frame's height, as large as
 *  fits `capW` of the width (at most `capK` times the callout's size: it was about 13 px tall on a phone).
 *  `&tokenp=0` = the old 9:16 shot */
const TOKEN_P_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tokenp') !== '0';
const TOKEN_P = { w: 1.72, lookV: 0.98, capY: 0.5, capW: 0.88, capK: 2.5 };
/** shot E in 16:9 (sweep 10 round 8): the same plate for the two lines that explain the glitch word (they were a
 *  callout of about 13 px capitals, the second line dim). In the close-up it sits centred under the sweet at `capY` of
 *  the frame's height, at most `capK` times the callout's size and `capW` of the width; after the cut back to the wide
 *  on "tastes" it sits across the two doors at `wideY`, in the band between the upper sweets and the hero sweet, at most
 *  `wideK`. `&tokenl=0` = the old callout */
const TOKEN_L_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tokenl') !== '0';
const TOKEN_L = { capY: 0.66, capW: 0.5, capK: 2.4, wideY: 0.535, wideK: 2.0 };
/** "TWIST" IN PLAIN WORDS (sweep 10 round 6; `&twistsay=0` = the ladder without it). `BRIDGE.ladder.what` is drawn
 *  under the ladder's title in 16:9 (`sizeL` px, the rungs move down `rowL`) and as a second line under the rung in
 *  9:16 (`sizeP` px, `rowP` below it), fitted to `maxP` of the frame's width in any language */
const TWIST_SAY = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('twistsay') !== '0', sizeL: 13, rowL: 22, sizeP: 15, rowP: 30, maxP: 0.9, ink: 'rgba(236,230,216,0.92)' };
/** 16:9: the hero token's label never sits lower than this (× the frame's height), so it stays above the read-along
 *  once the shot cuts back to the wide on "tastes" (it landed on the lyric line there) */
const TOKEN_LABEL_FLOOR = 0.69;
/** shot G: the cut down the aisle on "Real life?" and its slow push */
const FLOOD_CAM = { pos: V3(0.1, 1.45, -8.4), look: V3(-0.1, 1.32, -20), fov: 56, fovP: 66, push: 1.3 };
/** the flood: how long it takes to grow after "Twist", and its z range (ahead of the camera) */
const FLOOD_GROW = 2.2;
const FLOOD_Z = [-10.6, -18];
/** the first door (index from the camera end) that swings open in the flood */
const FLOOD_DOOR0 = 12;
/** shot H: the rack's camera (offset from the blank cover: across, up, back up the aisle) */
const RACK_CAM = { off: V3(0.45, 0.05, 1.45), offP: V3(0.16, -0.08, 1.75), fov: 38, fovP: 40, push: 0.3, lookP: 0.14, ap: 0.013 };
const RACK_TURNS = 1.4;
/** shot H: how much brighter the blank cover glows once the tube has died (the last image) */
const BLANK_LAST = 4;
/** shot H: exposure left once the tube has died */
const DARK_FLOOR = 0.3;
/** shot H: how far the forms sink back into the doors */
const RECEDE = 0.55;
/** shot H: the tube dies this long after "that." */
const DARK_LAG = 0.35;
/** focus sits this far behind the glass in the walk (the door content) */
const FOCUS_IN = 0.3;
/** the inside of the rung cabinets: a pastel case for the human twin, a night-navy one for Mink's */
const CASE_TINT = { human: '#5A4652', ai: '#141C33' };
/** every other door's blue night glow: in the opening wide → once the pairs light */
const NIGHT_GLOW = [0.32, 0.035];
/** shot A: the opening wide down the aisle (a low, slow push and rise toward the sign) */
const A_CAM = { pos: V3(0.25, 1.05, 1.2), look: V3(-0.05, 1.75, -14), fov: 40, fovP: 58, push: 1.4, rise: 0.15, focus: 8.5 };
/** shot A: which ceiling fixture flickers (A's index from the camera end; it sits ahead, in frame) */
const A_TUBE_U = 4.6;
/** the display-wall doors between (and either side of) the rung pairs: emptied and dark */
const SEPARATORS = [1, 4, 7, 10, 13];
/** the aisle's master light at night (A's night tube and door glows; rung doors compensate) */
const SET_LIGHT = 0.45;
/** the lyric turns red this long before "angry" (and back to blue as the word ends) */
const RED_LEAD = 0.03;
/** shots B-C (the long lens on the cages): the chromatic split's base (the cage wire doubled into red and blue lines
 *  at 1.35) and a deeper black lift (the dark shed read as a murky purple veil); the jolts on words still add */
const CAGE_GRADE = { aberration: 0.5, lift: [0.004, 0.002, 0.008] as [number, number, number] };
/** the walk's exposure (the night aisle stays dark round the lit pair, but what's in the doors must read) */
const WALK_EXPOSURE = 1.12;
/** grade */
const GRADE = { vignette: 0.5, aberration: 1.0, grain: 0.07, bloom: 0.3, bloomRadius: 0.8, halation: 0.22, saturation: 1.0, contrast: 1.06 };

type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

interface World {
  T: BridgeTimes;
  set: NightSet;
  rungs: Rungs;
  flood: Flood;
  rack: SpinnerRack;
  rackSpot: THREE.SpotLight;
  floodLights: THREE.PointLight[];
  /** the blank cover's world centre once the rack has stopped (spin 0): the rack shot's aim */
  blankRest: THREE.Vector3;
  /** Mink's speech track (every bridge line is Mink's; its mouth shows in pair 3) */
  talk: Talk;
}
let W: World;

function shotAt(T: BridgeTimes, t: number): Shot {
  const L = T.L;
  if (t < L[0] - CUT_LEAD) return 'A';
  if (t < L[1] - CUT_LEAD) return 'B';
  if (t < L[2] - CUT_LEAD) return 'C';
  if (t < L[3] - CUT_LEAD) return 'D';
  if (t < L[4] - CUT_LEAD) return 'E';
  if (t < L[5] - CUT_LEAD) return 'F';
  if (t < L[6] - CUT_LEAD) return 'G';
  return 'H';
}

/** the pair the camera is on (B, C: 0 · D: 1 · E: 2 · F, and the flood and rack after it: 3), from the FRAME
 *  time: the camera cuts from pair to pair on each line's first word */
function pairAt(T: BridgeTimes, ft: number) {
  const s = shotAt(T, ft);
  return s === 'A' || s === 'B' || s === 'C' ? 0 : s === 'D' ? 1 : s === 'E' ? 2 : 3;
}

/** the camera on the pairs (shots B–F): returns pos, look, fov. ft (the frame's time) picks the framing (cuts),
 *  t moves inside it */
function walkCam(T: BridgeTimes, S: NightSet, t: number, ft: number, P: boolean) {
  const eye = (k: number) => wallPt(S.pairU(k), PAIR_EYE_V, PAIR_EYE_W);
  const lookAt = (k: number) => wallPt(S.pairU(k), PAIR_LOOK_V, 0);
  const pf = P ? PAIR_FOV_P : PAIR_FOV;
  const k = pairAt(T, ft);
  const shot = shotAt(T, ft);
  const puppetPose = () => ({ pos: wallPt(S.doorU(1, 'R') + PUPPET_PUSH.du, P ? PUPPET_PUSH.vP + 0.12 : PAIR_EYE_V - 0.06, PUPPET_PUSH.w), look: wallPt(S.doorU(1, 'R') + PUPPET_PUSH.du, P ? PUPPET_PUSH.vP : PUPPET_PUSH.v, 0), fov: P ? PUPPET_PUSH.fovP : PUPPET_PUSH.fov });
  /** a still framing that creeps CREEP of the way toward what it looks at between t0 and t1 */
  const creep = (pos: THREE.Vector3, look: THREE.Vector3, t0: number, t1: number) => pos.clone().lerp(look, CREEP * minJerk(seg(t, t0, t1)));
  let pos: THREE.Vector3;
  let look: THREE.Vector3;
  let fov: number;
  if (k === 0) {
    // pair 0: shot B's long lens on Mink's cages (from the sheds' eye), creeping in; then C's slow zoom out
    const zf = P ? ZOOM_FOV_P : ZOOM_FOV;
    const za = P ? ZOOM_AT_P : ZOOM_AT;
    const zLook = wallPt(S.doorU(0, 'R') + za.u, za.v, za.w);
    const zb = minJerk(seg(t, T.L[0] - CUT_LEAD, T.L[1] - CUT_LEAD));
    const zo = 0.5 - 0.5 * Math.cos(Math.PI * seg(t, T.cheapest, T.cheapest + ZOOM_OUT));
    pos = eye(0);
    const fovB = zf[0] + (zf[1] - zf[0]) * zb;
    const th = (f: number) => Math.tan((f * Math.PI) / 360);
    const zt = Math.exp(Math.log(th(fovB)) + (Math.log(th(pf)) - Math.log(th(fovB))) * zo);
    fov = (Math.atan(zt) * 360) / Math.PI;
    // the aim: the cages' screen offset grows evenly with the zoom (so it moves least while the lens is long)
    look = zLook.clone().lerp(lookAt(0), (zo * zt) / th(pf));
  } else if (k === 1) {
    // pair 1: the pill | the paper "you"; cut to the puppets' close-up on "puppets" (they drop in on it)
    const close = ft >= T.puppets - CUT_LEAD;
    if (close) {
      const pe = puppetPose();
      pos = creep(pe.pos, pe.look, T.puppets - CUT_LEAD, T.L[3] - CUT_LEAD);
      look = pe.look;
      fov = pe.fov;
    } else {
      pos = creep(eye(1), lookAt(1), T.L[2] - CUT_LEAD, T.puppets - CUT_LEAD);
      look = lookAt(1);
      fov = pf;
    }
  } else if (k === 2) {
    // pair 2: the sweetener | the glitch-word candies; cut in to read the hero token on "Solid", back out on "tastes"
    const close = ft >= T.solid - TOKEN_CUT_LEAD && ft < T.tastes - CUT_LEAD;
    if (close) {
      const own = P && TOKEN_P_ON;
      const tp = wallPt(S.doorU(2, 'R'), TOKEN_PUSH.v, own ? TOKEN_P.w : TOKEN_PUSH.w);
      const tl = wallPt(S.doorU(2, 'R'), own ? TOKEN_P.lookV : 1.13, -0.2);
      pos = creep(tp, tl, T.solid - TOKEN_CUT_LEAD, T.tastes - CUT_LEAD);
      look = tl;
      fov = P ? TOKEN_PUSH.fovP : TOKEN_PUSH.fov;
    } else {
      const t0 = ft < T.solid ? T.L[3] - CUT_LEAD : T.tastes - CUT_LEAD;
      const t1 = ft < T.solid ? T.solid - TOKEN_CUT_LEAD : T.L[4] - CUT_LEAD;
      pos = creep(eye(2), lookAt(2), t0, t1);
      look = lookAt(2);
      fov = pf;
    }
  } else {
    // pair 3: the peacock | Mink; a slow lean toward Mink on "angry"
    pos = eye(3);
    look = lookAt(3);
    fov = pf;
    const lean = minJerk(seg(t, T.angry - 0.35, T.angry + 0.55)) * (P ? 0.35 : 1);
    pos.add(wallPt(0.18, 0, -0.35).sub(wallPt(0, 0, 0)).multiplyScalar(lean));
    look.add(wallPt(0.2, -0.05, 0).sub(wallPt(0, 0, 0)).multiplyScalar(lean));
  }
  void shot;
  return { pos, look, fov };
}

/** the dying tube's own flicker (for the grade's mis-registration) */
function flicker(t: number) {
  const a = Math.floor(t * 9);
  const b = Math.floor(t * 23);
  let v = 0.88 + 0.12 * Math.sin(t * 120);
  if (hash(a * 1.7) < 0.18) v *= 0.2 + 0.3 * hash(b);
  return v;
}

const section: CinemaSection = {
  // the rack's shot defocuses thin bright door frames behind it: more lens samples there (no split bokeh)
  samples: (_ctx, t) => (W && shotAt(W.T, t) === 'H' ? SAMPLES_RACK : W && shotAt(W.T, t) === 'G' ? SAMPLES_FLOOD : SAMPLES),
  shutter: (_ctx, t) => {
    if (!W) return 0.5;
    const T = W.T;
    // the rack's spin: short enough that the covers read as they pass
    if (t > T.L[6] - CUT_LEAD && t < T.like3) return 0.3;
    return 0.5;
  },

  async setup(ctx) {
    layFilmLook(ctx.cin);
    const t0 = performance.now();
    setEnv(ctx.cin.envMap);
    await Promise.all([fontsReady(), aisleReady()]);
    const T = bridgeTimes(ctx);
    const set = new NightSet(ctx.cin, {
      plates: { left: BRIDGE.headers.left, right: BRIDGE.headers.right },
      sign: BRIDGE.sign,
    });
    ctx.group.add(set.group);
    const rungs = new Rungs(set);
    await rungs.build(T, { envMap: ctx.cin.envMap, renderer: ctx.cin.renderer });
    const flood = new Flood({ W: AISLE_W, doorW: DOOR_W, z0: FLOOD_Z[0], z1: FLOOD_Z[1], clearZ: -RACK_U });
    ctx.group.add(flood.mesh);
    const rack = new SpinnerRack({ covers: BRIDGE.rack.covers, header: BRIDGE.rack.header, blank: BRIDGE.rack.blank, blankSub: BRIDGE.rack.blankSub });
    rack.group.position.copy(wallPt(RACK_U, 0, AISLE_W / 2));
    // the rack's blank face turns toward the camera end of the aisle (+z)
    rack.group.rotation.y = 0;
    ctx.group.add(rack.group);
    const rackSpot = new THREE.SpotLight('#FFE9C8', 0, 6, 0.42, 0.6, 1.3);
    ctx.group.add(rackSpot, rackSpot.target);
    const floodLights: THREE.PointLight[] = [];
    for (let i = 0; i < 3; i++) {
      const L = new THREE.PointLight(NIGHT.ai, 0, 6, 1.4);
      L.position.set(i === 1 ? 0.6 : -0.6, 0.9, -9.5 - i * 2.3);
      ctx.group.add(L);
      floodLights.push(L);
    }
    // the peacock's fan is wider than its door: clip it at the case walls
    ctx.cin.renderer.localClippingEnabled = true;
    fixEnv(ctx.group, 0.2);
    rack.pose(0, { spin: 0, blankGlow: 0 });
    rack.group.updateMatrixWorld(true);
    const blankRest = rack.blankWorld();
    const talk = track(ctx.clock.linesIn('bridge').flatMap((l) => l.words as Word[]));
    W = { T, set, rungs, flood, rack, rackSpot, floodLights, blankRest, talk };
    console.warn(`[ic bridge] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },

  prepare(_ctx, t) {
    if (!W) return;
    W.rungs.prepare(t, W.T);
  },

  update(ctx, sub) {
    const t = sub.t;
    const T = W.T;
    const cin = ctx.cin;
    const P = cin.portrait;
    const S = W.set;
    // the shot is chosen by the FRAME time: a frame's sub-frames never straddle a cut
    const s = shotAt(T, sub.frameT);
    cin.scene.background = new THREE.Color(NIGHT.void);
    const G = cin.grade;
    Object.assign(G, GRADE);
    G.lift = [0.01, 0.005, 0.013];
    G.gain = [0.99, 1.03, 0.94];
    // ---- the flood (shots G–H): every door ahead opens, the forms grow
    const grow = smooth(seg(t, T.twistA + 0.1, T.twistA + FLOOD_GROW));
    const floodOut = s === 'G' || s === 'H' ? 1 : 0;
    // ---- door content and light levels
    // the door contents stay through the turn (they leave frame) and go once we face down the aisle
    const { lv, glow } = W.rungs.pose(t, T, { floodOut: s === 'H' ? 1 : 0, near: pairAt(T, sub.frameT), flood: floodOut, jaw: jawAt(t, W.talk), tokenClose: sub.frameT >= T.solid - TOKEN_CUT_LEAD && sub.frameT < T.tastes - CUT_LEAD });
    // ---- the set: rung doors at their levels; every other door a faint blue night glow
    const doors: DoorState[] = [];
    const rungDoor = new Set<number>();
    PAIRS.forEach((i0, k) => {
      for (const [side, di] of [['L', i0], ['R', i0 + 1]] as const) {
        rungDoor.add(di);
        const v = Math.max(glow[k][side === 'L' ? 0 : 1], s === 'A' ? 0.25 : 0);
        doors.push({ side: 'L', i: di, tubs: false, shelves: false, walls: true, tint: side === 'L' ? CASE_TINT.human : CASE_TINT.ai, glow: (0.04 + 0.5 * v) / SET_LIGHT, glowColor: side === 'L' ? NIGHT.warm : NIGHT.ai, fog: 0.04, frost: 0.08 });
      }
    });
    // the whole aisle's faint blue night glow: brighter in the opening wide, low once the pairs light
    const nightGlow = NIGHT_GLOW[1] + (NIGHT_GLOW[0] - NIGHT_GLOW[1]) * (1 - smooth(seg(t, T.L[0] - 0.4, T.L[0] + 0.6)));
    const openA = smooth(seg(t, T.twistA - 0.05, T.twistA + 0.45));
    const openB = smooth(seg(t, T.twistB - 0.05, T.twistB + 0.45));
    for (let i = 0; i < 24; i++) {
      for (const side of ['L', 'R'] as const) {
        if (side === 'L' && rungDoor.has(i)) continue;
        if (side === 'L' && SEPARATORS.includes(i) && !floodOut) {
          // the single doors between pairs: empty and dark, so each lit pair stands alone
          doors.push({ side, i, tubs: false, shelves: false, walls: true, tint: '#06070A', glow: 0, fog: 0.2 });
          continue;
        }
        const op = floodOut && i >= FLOOD_DOOR0 ? (side === 'L' ? openA : openB) : 0;
        doors.push({
          side,
          i,
          open: op * (0.85 + 0.15 * hash(i * 3 + (side === 'L' ? 1 : 2))),
          openT: side === 'L' ? T.twistA : T.twistB,
          glow: nightGlow + 0.9 * op,
          glowColor: NIGHT.ai,
          tubs: !(op > 0),
          fog: 0.12,
          fogOut: op * 0.8,
        });
      }
    }
    // the flickering tube follows the action
    let tubeU = S.pairU(pairAt(T, sub.frameT));
    if (s === 'A') tubeU = A_TUBE_U;
    if (s === 'G') tubeU = 9.9;
    if (s === 'H') tubeU = RACK_U;
    // the tube stutters on at the top of the bridge and dies after the last word
    const wake = s === 'A' ? smooth(seg(t, T.t0 + 0.15, T.t0 + 0.7)) * (t < T.t0 + 0.5 ? (hash(Math.floor(t * 20)) > 0.5 ? 1 : 0.1) : 1) : 1;
    const dieU = seg(t, T.thatEnd + DARK_LAG, T.thatEnd + DARK_LAG + 0.25);
    const die = 1 - dieU * (hash(Math.floor(t * 18)) > 0.3 || dieU >= 1 ? 1 : 0.6);
    const light = Math.max(0, wake * die);
    S.update(t, {
      tubeU,
      flicker: s === 'G' ? 0.9 : 0.55,
      doors,
      reflect: s === 'A' || s === 'G' || s === 'H',
      // only the pair we're at keeps its signs lit: a neighbour's MINK and tag at the frame's edge read as words under the ladder
      plates: (k) => (k === pairAt(T, sub.frameT) || s === 'A' ? [lv[k][0], lv[k][1]] : [0, 0]),
      light: Math.max(s === 'H' ? 0.0 : 0.04, light) * SET_LIGHT,
    });
    // the forms recede in H (the realistic story is the one nobody wrote: the rack holds the frame)
    const recede = s === 'H' ? smooth(seg(t, T.L[6] - CUT_LEAD, T.L[6] + 0.8)) : 0;
    W.flood.pose(t, { grow: floodOut ? grow * (1 - RECEDE * recede) : 0, glow: 1 - 0.6 * recede, light });
    W.floodLights.forEach((L, i) => (L.intensity = floodOut ? 1.4 * grow * (s === 'H' ? 0.4 : 1) * light * (0.8 + 0.2 * Math.sin(t * 2 + i)) : 0));
    // ---- the rack (shot H): turns, slows, stops with the blank cover facing us on "like"
    const spinU = seg(t, T.L[6] - CUT_LEAD - 0.6, T.like3 + 0.05);
    const spin = -RACK_TURNS * Math.PI * 2 * Math.pow(1 - spinU, 2.2);
    // the blank cover lights on "like"; when the tube dies it is the last thing left glowing
    W.rack.pose(t, { spin, blankGlow: smooth(seg(t, T.like3, T.that + 0.3)) * (1 + BLANK_LAST * (1 - light)) });
    const rp = W.rack.group.position;
    W.rackSpot.position.set(rp.x, 3.2, rp.z + 0.4);
    W.rackSpot.target.position.set(rp.x, 0.9, rp.z);
    W.rackSpot.target.updateMatrixWorld();
    W.rackSpot.intensity = s === 'H' ? 14 * light : 0;
    // ---- camera
    let pos: THREE.Vector3;
    let look: THREE.Vector3;
    let fov: number;
    let ap = 0.012;
    let focus: number;
    if (s === 'A') {
      const u = smooth(seg(t, T.t0, T.L[0]));
      pos = A_CAM.pos.clone().add(V3(0, A_CAM.rise * u, -A_CAM.push * u));
      look = A_CAM.look.clone();
      fov = P ? A_CAM.fovP : A_CAM.fov;
      ap = 0.02;
      focus = A_CAM.focus;
    } else if (s === 'G') {
      // cut down the aisle on "Real life?"; one slow push as the forms spill out
      const t0 = T.L[5] - CUT_LEAD;
      const push = minJerk(seg(t, t0, T.L[6] - CUT_LEAD));
      pos = FLOOD_CAM.pos.clone().add(V3(0, 0, -FLOOD_CAM.push * push));
      look = FLOOD_CAM.look.clone();
      fov = P ? FLOOD_CAM.fovP : FLOOD_CAM.fov;
      ap = 0.015;
      // focus: on the forms as they spill out, then racks to the tag for "recognize"
      const tagD = pos.distanceTo(W.rungs.floodTagPos());
      focus = 5.5 + (tagD - 5.5) * smooth(seg(t, T.world - 0.2, T.recognize));
    } else if (s === 'H') {
      // aimed at where the blank cover comes to rest (the camera never chases the spinning cover)
      const bw = W.blankRest.clone();
      const off = (P ? RACK_CAM.offP : RACK_CAM.off).clone();
      const push = minJerk(seg(t, T.L[6] - CUT_LEAD, T.thatEnd + 1.2));
      pos = V3(bw.x + off.x * (1 - 0.3 * push), bw.y + off.y, bw.z + off.z * (1 - RACK_CAM.push * push));
      look = bw.clone().add(V3(-0.02, P ? RACK_CAM.lookP : 0.02, 0));
      fov = P ? RACK_CAM.fovP : RACK_CAM.fov;
      ap = RACK_CAM.ap;
      focus = pos.distanceTo(bw);
    } else {
      const c = walkCam(T, S, t, sub.frameT, P);
      pos = c.pos;
      look = c.look;
      fov = c.fov;
      ap = s === 'B' ? 0.006 : 0.01;
      focus = pos.x + AISLE_W / 2 + FOCUS_IN;
    }
    cin.shot(pos, look, { fov, aperture: ap, focus });
    // mis-registration: the chromatic split and a tear when a door stutters on
    let jolt = 0;
    for (const w of [T.zero, T.cages, T.pill, T.swap, T.fake, T.gibberish, T.peacocks, T.angry, T.twistA, T.twistB]) jolt = Math.max(jolt, hit(t, w, 0.12));
    const cageShot = s === 'B' || s === 'C';
    if (cageShot) G.lift = [...CAGE_GRADE.lift];
    G.aberration = (cageShot ? CAGE_GRADE.aberration : GRADE.aberration) + 2.2 * jolt + 0.4 * (1 - flicker(t));
    G.glitch = 0.18 * jolt;
    G.exposure = WALK_EXPOSURE;
    if (s === 'H') {
      G.vignette = 0.72;
      // the tube dies: the room's last light (reflections) sinks with it
      G.exposure = 0.95 * (DARK_FLOOR + (1 - DARK_FLOOR) * light);
    }
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const s = shotAt(W.T, t);
    frameMarks(c, cin.W, cin.H, 0.5);
    c.save();
    mono(c, 13, 500);
    c.fillStyle = HUD.dim;
    c.fillText(SHARED.slate, 64, 64);
    c.fillStyle = HUD.bone;
    mono(c, 15, 500);
    c.fillText(BRIDGE.chapter, 64, 88);
    c.restore();
    // (9:16's rack: the sign rises to the top of the frame as the camera pushes in, under these two lines; by then the
    // vignettes are over, so they stand down at the cut)
    if (!(s === 'H' && cin.portrait)) {
      chip(ctx, t);
      ladder(ctx, t, s);
    }
    if (s === 'B' || s === 'C') gauge(ctx, t);
    if (s === 'D') youCallout(ctx, t);
    if (s === 'E') tokenCallout(ctx, t);
    if (s === 'F') whyMark(ctx, t);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const T = W?.T;
    // Mink is the machine voice: blue mono; red only while "angry" is sung (the kit themes a whole
    // line, so the window is exactly the word: it ends before "Nobody" starts)
    const red = !!T && t >= T.angry - RED_LEAD && t < Math.min(T.angryEnd, T.nobody - 0.01);
    return { place: 'low', theme: red ? 'red' : 'blue', font: 'mono', width: P ? 0.9 : 0.74, scale: P ? 0.92 : 1 };
  },
};
export default section;

/** the disclaimer chip, top right (portrait: top centre), the whole bridge */
function chip(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const T = W.T;
  const P = cin.portrait;
  const a = smooth(seg(t, T.t0 + 0.3, T.t0 + 0.8)) * (1 - seg(t, T.t1 - 0.15, T.t1));
  if (a <= 0.01) return;
  const [l1, l2] = BRIDGE.chip.split(' · ');
  c.save();
  c.globalAlpha = a;
  const k = P ? 1.25 : 1.1;
  mono(c, Math.round(15 * k), 600);
  const w1 = c.measureText(l1).width;
  mono(c, Math.round(15 * k), 500);
  const w2 = c.measureText(l2).width;
  const pad = 14 * k;
  const gap = 18 * k;
  const w = w1 + w2 + pad * 2 + gap;
  const h = 34 * k;
  const x = P ? cin.W / 2 - w / 2 : cin.W - 64 - w;
  const y = P ? 118 : 64 - h * 0.7;
  c.fillStyle = 'rgba(6,8,12,0.78)';
  c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(111,160,255,0.85)';
  c.lineWidth = 1.5;
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  c.fillStyle = HUD.bone;
  mono(c, Math.round(15 * k), 600);
  c.fillText(l1, x + pad, y + h * 0.66);
  c.fillStyle = HUD.blue;
  mono(c, Math.round(15 * k), 500);
  c.fillText(l2, x + pad + w1 + gap, y + h * 0.66);
  c.restore();
}

/** the ladder of twists, top left under the slate: the current rung lights */
function ladder(ctx: SectionCtx, t: number, s: Shot) {
  const cin = ctx.cin;
  const c = cin.hud;
  const P = cin.portrait;
  const T = W.T;
  const a = smooth(seg(t, T.t0 + 0.5, T.L[0])) * (1 - seg(t, T.t1 - 0.15, T.t1));
  if (a <= 0.01) return;
  const cur = s === 'A' ? -1 : s === 'B' || s === 'C' ? 0 : s === 'D' ? 1 : s === 'E' ? 2 : s === 'F' ? 3 : 4;
  const since = [T.L[0], T.L[2], T.L[3], T.L[4], T.L[5]][Math.max(0, cur)] - CUT_LEAD;
  if (P) return ladderCompact(ctx, t, cur, since, a);
  const k = P ? 1.15 : 1.0;
  const x = 64;
  const y0 = P ? 236 : 132;
  const rowH = 30 * k;
  const n = BRIDGE.ladder.rungs.length;
  c.save();
  c.globalAlpha = a;
  // a dark backing as wide as the longest row (the words must read over the lit doors and whatever sign drifts behind them)
  let widest = 0;
  mono(c, Math.round(12 * k), 500);
  for (const [main, sub] of BRIDGE.ladder.rungs) {
    const mw = c.measureText(main).width;
    mono(c, Math.round(11 * k), 400);
    widest = Math.max(widest, mw + 12 + c.measureText(sub).width);
    mono(c, Math.round(12 * k), 500);
  }
  // what a twist is, in plain words, under the title (the box grows to hold it)
  const say = TWIST_SAY.on ? BRIDGE.ladder.what : '';
  const sayH = say ? TWIST_SAY.rowL : 0;
  mono(c, TWIST_SAY.sizeL, 500);
  const boxW = Math.max(28 * k + widest + 34, say ? c.measureText(say).width + 28 : 0);
  mono(c, Math.round(12 * k), 500);
  c.fillStyle = 'rgba(6,8,12,0.72)';
  c.fillRect(x - 14, y0 - 24, boxW, 14 * k + rowH * n + 34 + sayH);
  c.fillStyle = HUD.dim;
  c.fillText(BRIDGE.ladder.title, x, y0);
  if (say) {
    mono(c, TWIST_SAY.sizeL, 500);
    c.fillStyle = TWIST_SAY.ink;
    c.fillText(say, x, y0 + sayH);
  }
  // the rails
  const top = y0 + 14 * k + sayH;
  const bot = top + rowH * n;
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1.2;
  for (const rx of [x + 2, x + 16 * k]) {
    c.beginPath();
    c.moveTo(rx, top);
    c.lineTo(rx, bot);
    c.stroke();
  }
  // rungs bottom (0 twists) to top (real life)
  for (let i = 0; i < n; i++) {
    const ry = bot - rowH * (i + 0.5);
    const on = i === cur;
    const past = i < cur;
    const pop = on ? easeOutBack(seg(t, since, since + 0.35)) : 1;
    c.strokeStyle = on ? HUD.blue : past ? 'rgba(236,230,216,0.55)' : HUD.faint;
    c.lineWidth = on ? 2.4 : 1.2;
    c.beginPath();
    c.moveTo(x + 2, ry);
    c.lineTo(x + 16 * k, ry);
    c.stroke();
    const [main, sub] = BRIDGE.ladder.rungs[i];
    mono(c, Math.round((on ? 14 : 12) * k * (0.9 + 0.1 * pop)), on ? 600 : 500);
    const tx = x + 28 * k;
    if (on) {
      const w = c.measureText(main).width;
      c.fillStyle = 'rgba(61,123,255,0.22)';
      c.fillRect(tx - 6, ry - 15 * k, w + 12, 21 * k);
    }
    c.fillStyle = on ? '#EAF1FF' : past ? 'rgba(236,230,216,0.8)' : 'rgba(236,230,216,0.62)';
    c.fillText(main, tx, ry + 1);
    const mw = c.measureText(main).width;
    mono(c, Math.round(11 * k), 400);
    c.fillStyle = on ? HUD.blue : 'rgba(236,230,216,0.5)';
    c.fillText(sub, tx + mw + 12, ry + 1);
  }
  c.restore();
}

/** portrait: the ladder as one line under the chip: five pips (bottom rung first) and the current rung */
function ladderCompact(ctx: SectionCtx, t: number, cur: number, since: number, a: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const n = BRIDGE.ladder.rungs.length;
  const y = 196;
  const pip = 26;
  const gap = 6;
  const label = cur >= 0 ? BRIDGE.ladder.rungs[cur] : null;
  c.save();
  c.globalAlpha = a;
  mono(c, 17, 600);
  const lw = label ? c.measureText(label[0]).width : 0;
  mono(c, 13, 500);
  const sw = label ? c.measureText(label[1]).width : 0;
  const total = n * pip + (n - 1) * gap + (label ? 18 + lw + 12 + sw : 0);
  let x = cin.W / 2 - total / 2;
  // a dark backing, so the line reads over anything (the rack's sign, a lit door)
  c.fillStyle = 'rgba(6,8,12,0.72)';
  c.fillRect(x - 14, y - 20, total + 28, 34);
  for (let i = 0; i < n; i++) {
    const on = i === cur;
    const past = i < cur;
    c.fillStyle = on ? HUD.blue : past ? 'rgba(236,230,216,0.55)' : 'rgba(236,230,216,0.18)';
    const pop = on ? easeOutBack(seg(t, since, since + 0.35)) : 1;
    const h = on ? 8 * pop : 4;
    c.fillRect(x, y - h / 2, pip, h);
    x += pip + gap;
  }
  if (label) {
    x += 12;
    mono(c, 17, 600);
    c.fillStyle = '#EAF1FF';
    c.fillText(label[0], x, y + 6);
    x += lw + 12;
    mono(c, 13, 500);
    c.fillStyle = HUD.blue;
    c.fillText(label[1], x, y + 6);
  }
  // what a twist is, in plain words: a second line, centred, on its own dark backing, fitted to the frame's width
  if (TWIST_SAY.on) {
    const say = BRIDGE.ladder.what;
    let px = TWIST_SAY.sizeP;
    mono(c, px, 500);
    const w0 = c.measureText(say).width;
    if (w0 > cin.W * TWIST_SAY.maxP - 28) mono(c, (px = Math.floor((px * (cin.W * TWIST_SAY.maxP - 28)) / w0)), 500);
    const sw2 = c.measureText(say).width;
    const y2 = y + TWIST_SAY.rowP;
    c.fillStyle = 'rgba(6,8,12,0.72)';
    c.fillRect(cin.W / 2 - sw2 / 2 - 14, y2 - 14, sw2 + 28, 28);
    c.fillStyle = TWIST_SAY.ink;
    c.textAlign = 'center';
    c.fillText(say, cin.W / 2, y2 + 6);
    c.textAlign = 'left';
  }
  c.restore();
}

/** shot B: the DELIGHT gauge (film-UI instrument): the needle swings up on "smiles" and pins on "exactly" */
function gauge(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const T = W.T;
  const P = cin.portrait;
  const a = seg(t, T.smiles - 0.2, T.smiles + 0.2) * (1 - seg(t, T.cheapest + 0.2, T.cheapest + 0.6));
  if (a <= 0.01) return;
  const c = cin.hud;
  const g = cin.glow;
  const R = P ? 92 : 96;
  // the whole instrument (ring R + 22) stays ≥ 64 px from the edge
  const cx = P ? cin.W - 64 - R - 22 - 30 : cin.W - 64 - R - 22 - 30;
  const cy = P ? 440 : cin.H * 0.42;
  const A0 = Math.PI * 0.8;
  const A1 = Math.PI * 2.2;
  // the reading: 0.35 → 0.92 on "smiles" → slams to 1 (and past, against the pin) on "exactly"
  const up = smooth(seg(t, T.smiles, T.smiles + 0.5));
  const pin = seg(t, T.exactly, T.exactly + 0.12);
  const jitter = pin > 0 ? 0.012 * Math.sin(t * 70) * Math.exp(-(t - T.exactly) * 2) : 0;
  const v = Math.min(1.04, 0.35 + 0.57 * up + 0.12 * pin + jitter);
  c.save();
  c.globalAlpha = a;
  c.fillStyle = 'rgba(5,7,11,0.7)';
  c.beginPath();
  c.arc(cx, cy, R + 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(cx, cy, R + 22, 0, Math.PI * 2);
  c.stroke();
  // scale: ticks, with the top fifth in hot blue
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const an = A0 + (A1 - A0) * u;
    const L = i % 5 === 0 ? 14 : 7;
    c.strokeStyle = u >= 0.8 ? HUD.blue : 'rgba(236,230,216,0.6)';
    c.lineWidth = i % 5 === 0 ? 2 : 1.2;
    c.beginPath();
    c.moveTo(cx + Math.cos(an) * R, cy + Math.sin(an) * R);
    c.lineTo(cx + Math.cos(an) * (R - L), cy + Math.sin(an) * (R - L));
    c.stroke();
  }
  // the needle
  const an = A0 + (A1 - A0) * v;
  for (const [cc, glow] of [
    [g, true],
    [c, false],
  ] as const) {
    cc.save();
    cc.globalAlpha = a * (glow ? 0.8 : 1);
    cc.strokeStyle = glow ? '#3D7BFF' : '#EAF1FF';
    cc.lineWidth = glow ? 6 : 3;
    cc.beginPath();
    cc.moveTo(cx - Math.cos(an) * 14, cy - Math.sin(an) * 14);
    cc.lineTo(cx + Math.cos(an) * (R - 6), cy + Math.sin(an) * (R - 6));
    cc.stroke();
    cc.restore();
  }
  c.fillStyle = '#EAF1FF';
  c.beginPath();
  c.arc(cx, cy, 6, 0, Math.PI * 2);
  c.fill();
  c.textAlign = 'center';
  mono(c, 15, 600);
  c.fillStyle = HUD.bone;
  c.fillText(BRIDGE.gauge.label, cx, cy - R * 0.3);
  mono(c, 12, 500);
  c.fillStyle = HUD.dim;
  c.fillText(BRIDGE.gauge.max, cx + Math.cos(A1 - 0.1) * (R - 34), cy + Math.sin(A1 - 0.1) * (R - 34) + 4);
  // PINNED stamp-chip under the dial on "exactly"
  if (pin > 0) {
    const pa = easeOutBack(pin, 2.4);
    mono(c, 16, 700);
    const w = c.measureText(BRIDGE.gauge.pinned).width + 26;
    c.save();
    c.translate(cx, cy + R + 52);
    c.scale(pa, pa);
    c.fillStyle = HUD.blue;
    c.fillRect(-w / 2, -16, w, 28);
    c.fillStyle = '#05070b';
    c.fillText(BRIDGE.gauge.pinned, 0, 4);
    c.restore();
  }
  c.restore();
}

/** shot D: YOU, on the paper person standing in Mink's door, until it's swapped out */
function youCallout(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const T = W.T;
  const P = cin.portrait;
  const a = seg(t, T.twist + 0.25, T.twist + 0.45) * (1 - seg(t, T.swap + 0.05, T.swap + 0.2));
  if (a <= 0.01) return;
  // the leader points at the hair, up and clear of the read-along (it ended on the chest, inside the lyric's first line)
  const p = cin.project(W.rungs.puppets.you.localToWorld(V3(0.06, 1.12, 0)));
  if (!p.visible) return;
  callout(cin.hud, p.x, p.y, 18, p.x + (P ? 70 : 130), p.y - (P ? 70 : 60), BRIDGE.you, '', a, HUD.bone, P ? 1.6 : 1.8);
}

/** shot E: a callout on the hero token: what it is (a real glitch-word, 2023) */
function tokenCallout(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const T = W.T;
  const P = cin.portrait;
  const a = seg(t, T.solid, T.solid + 0.25) * (1 - seg(t, T.today + 0.2, T.today + 0.45));
  if (a <= 0.01) return;
  const g = W.set.content(2, 'R');
  const p = cin.project(g.localToWorld(V3(0.12, 1.12, -0.18)));
  if (!p.visible) return;
  if (P ? TOKEN_P_ON : TOKEN_L_ON) {
    // 9:16 (TOKEN_P) and 16:9 (TOKEN_L): the two lines as a centred plate, as large as its share of the width takes
    const c = cin.hud;
    c.save();
    c.globalAlpha = a;
    mono(c, 13, 500);
    const tw1 = c.measureText(BRIDGE.tokenFoot).width;
    mono(c, 11, 400);
    const vw1 = c.measureText(BRIDGE.tokenSub).width;
    // (16:9: under the sweet in the close-up, across the doors once the shot has cut back to the wide)
    const wide = !P && !(t >= T.solid - TOKEN_CUT_LEAD && t < T.tastes - CUT_LEAD);
    const capK = P ? TOKEN_P.capK : wide ? TOKEN_L.wideK : TOKEN_L.capK;
    const capW = P ? TOKEN_P.capW : TOKEN_L.capW;
    const k = Math.min(capK, (cin.W * capW) / (Math.max(tw1, vw1) + 16));
    const pd = 8 * k;
    const y = cin.H * (P ? TOKEN_P.capY : wide ? TOKEN_L.wideY : TOKEN_L.capY);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    // a thin leader from the ring to the plate: down to its top, or (the plate above the ring, as in the wide) up to
    // its foot, so the line never runs behind the plate's second row (`&tokenl=0` also gives 9:16 back its old leader)
    c.strokeStyle = HUD.blue;
    c.lineWidth = 1.2 * Math.max(1, k * 0.8);
    c.beginPath();
    c.arc(p.x, p.y, 16, 0, Math.PI * 2);
    if (p.y < y || !TOKEN_L_ON) {
      c.moveTo(p.x, p.y + 16);
      c.lineTo(p.x, y - 11 * k);
    } else {
      c.moveTo(p.x, p.y - 16);
      c.lineTo(p.x, y + 27 * k);
    }
    c.stroke();
    mono(c, Math.round(13 * k), 500);
    const tw = c.measureText(BRIDGE.tokenFoot).width;
    c.fillStyle = HUD.blue;
    c.fillRect(cin.W / 2 - tw / 2 - pd, y - 11 * k, tw + pd * 2, 19 * k);
    c.fillStyle = '#05070b';
    c.fillText(BRIDGE.tokenFoot, cin.W / 2 - tw / 2, y + 3.5 * k);
    mono(c, Math.round(11 * k), 400);
    const vw = c.measureText(BRIDGE.tokenSub).width;
    c.fillStyle = 'rgba(8,10,16,0.82)';
    c.fillRect(cin.W / 2 - vw / 2 - pd, y + 8 * k, vw + pd * 2, 19 * k);
    c.fillStyle = HUD.sub;
    c.fillText(BRIDGE.tokenSub, cin.W / 2 - vw / 2, y + 21.5 * k);
    c.restore();
    return;
  }
  // the label sits below-left of the token, clear of the lyric zone and the frame edge
  const lx = P ? Math.max(cin.W * 0.5, p.x - 40) : p.x - 60;
  const ly = P ? p.y + 170 : Math.min(p.y + 175, cin.H * TOKEN_LABEL_FLOOR);
  callout(cin.hud, p.x, p.y, 16, lx, ly, BRIDGE.tokenFoot, BRIDGE.tokenSub, a, HUD.blue, P ? 1.25 : 1.4);
}

/** shot F: the question mark on "Nobody knows why": a leader from Mink's grin to a big ? beside its door */
function whyMark(ctx: SectionCtx, t: number) {
  const cin = ctx.cin;
  const T = W.T;
  const P = cin.portrait;
  const a = seg(t, T.nobody - 0.02, T.nobody + 0.12);
  if (a <= 0.01) return;
  const S = W.set;
  const face = cin.project(W.rungs.mink.anchor('mouth'));
  // landscape: in the dark beside Mink's door; portrait: above its plate
  const qw = P ? wallPt(S.pairU(3), 1.72, 0.12) : wallPt(S.doorU(3, 'R') + 0.72, 1.62, 0.05);
  const q = cin.project(qw);
  // keep the ? and its label ≥ 64 px inside the frame
  q.x = Math.min(cin.W - 64 - 150, Math.max(64 + 150, q.x));
  const pop = easeOutBack(seg(t, T.nobody - 0.02, T.nobody + 0.35), 2.2);
  const wob = Math.sin((t - T.nobody) * 5) * 0.06 * Math.exp(-(t - T.nobody) * 1.5);
  const size = (P ? 150 : 190) * pop;
  const c = cin.hud;
  // the leader line
  c.save();
  c.globalAlpha = a * 0.9;
  c.strokeStyle = HUD.blue;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(face.x, face.y, 12, 0, Math.PI * 2);
  c.moveTo(face.x + (q.x > face.x ? 12 : -12), face.y);
  c.lineTo(q.x + (q.x > face.x ? -size * 0.32 : size * 0.32), q.y - size * 0.1);
  c.stroke();
  c.restore();
  for (const [c2, glow] of [
    [cin.glow, true],
    [cin.hud, false],
  ] as const) {
    c2.save();
    c2.globalAlpha = a * (glow ? 0.7 : 1);
    c2.translate(q.x, q.y);
    c2.rotate(wob);
    c2.textAlign = 'center';
    c2.font = `900 ${size}px "Big Shoulders Display"`;
    c2.fillStyle = glow ? '#3D7BFF' : '#EAF1FF';
    c2.fillText(BRIDGE.why, 0, size * 0.35);
    c2.restore();
  }
}
