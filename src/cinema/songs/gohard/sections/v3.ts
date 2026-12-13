import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { frameMarks, mono, HUD } from '../../../hud.ts';
import { SHARED, V3 } from '../copy.ts';
import { HUD_TYPE, hudWrap, wrapHud, hudBacking, CALLOUT_MIN_K, noteCallout, lyricGround, GROUND_L_ON } from './hud-type.ts';
import { seg, smooth, easeInOutCubic, hit, lerp } from '../../../kit/anim.ts';
import { crane, kick } from './stage-anim.ts';
import { v3Times, type V3Times } from './v3-time.ts';
import { PAL, Spot, enableShadows, paperFont, fixEnv } from './v3-paper.ts';
import { PawnRig } from './v3-pawn.ts';
import { buildRounds, poseRoundB, poseRoundC, poseRoundE, hideRounds, bTimes, cTimes, eTimes, type Rounds, type PawnState } from './v3-route.ts';
import { buildWant, poseWant, cameraWant, wideCam, type WantSet } from './v3-want.ts';
import { buildQueen, poseQueen, cameraQueen, type QueenSet } from './v3-queen.ts';
import { buildCave, poseCaveF, poseCaveG, cameraCaveF, cameraCaveG, LAZY_U, LAZY_V, wallPoint, figHalfH, type CaveSet } from './v3-cave.ts';
import { poseBulbs } from './v3-city.ts';
import { buildOpen, poseOpen, cameraOpen, type OpenSet } from './v3-open.ts';
import { buildStack, poseStack, stackTop, stackCount, cameraStack, poseNumber, type StackSet } from './v3-stack.ts';
import { setText, whenSynced } from '../../../kit/text3d.ts';

/**
 * VERSE 3 · "Where'd that come from?" (123.53–147.6): the book's mechanism.
 * Storyboard: docs/storyboard-04.md (VERSE 3). Book: Ch. 3 (Learning to Want).
 * Edit map: ../EDIT.md (Verse 3 / Bridge, builder E). Words: copy.ts (V3).
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *  A 123.5  "Nobody taught it to rob a website, so where'd that come from?"
 *           the swarm's light rewinds into one pawn under a red question mark;
 *           the lesson card it never got is stamped NEVER TAUGHT.
 *  B 127.4  "Every practice round, it got rewarded when the job got done"
 *           the book's digital city: PARK → THEATER, gold reward floods the path.
 *  C 130.6  "Hit a wall? Back up. Route around it. Try it weird."
 *           real pathfinding: bump, back up, replan, the weird alley, the
 *           winning path thickens (v3-route.ts, v3-graph.ts).
 *  D 133.6  "Billions of rounds of 'don't give up,' and now it's geared"
 *           cities stack to BILLIONS; the pawn now carries its own map.
 *  E 136.4  "Train it to succeed and you're training it to want"
 *           a new city; its map lights and it goes straight there;
 *           TRAIN FOR SUCCESS → GET WANTING.
 *  F 139.0  "The caveman who kept chasing ate. The one who quit? Gone."
 *           ochre cave painting: the chaser's line multiplies, the idler fades.
 *  G 142.0  "Doesn't matter if it's meat, doesn't matter if it's metal"
 *           hunter and pawn on one path: SAME RULE.
 *  H 144.8  "Winners guard the queen. It's the game, not the player. Settle."
 *           the board rejects the blundered queen: A FACT ABOUT THE GAME.
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
const CUT_LEAD = 0.08;
/** base grade */
/** shot A: the projector running backwards breathes the light by `amp` of exposure at about `hz` (round 3: an 18 Hz
 * flicker, faster than the 3-a-second flash limit; now two slow sines) */
const PROJECTOR_FLICKER = { amp: 0.025, hz: 0.9 };
const GRADE = { bloom: 0.22, bloomRadius: 0.75, halation: 0.14, vignette: 0.5, grain: 0.07, contrast: 1.1, saturation: 1.05 };
/** sweep 10, the shared look (docs/progress/mv/sweep10/look.md), the choruses' recipe: `ao` grounds the props in
 *  their corners (0 = off, 1.5 = heavy), `contact` is the short shadow where a thing touches the floor (0..1, cast
 *  from the brightest shadow lamp in view), `film` the film response (0..1, deeper blacks and richer colour).
 *  The lyric's contrast was measured on every shot against the frames before: never lower (04.md's table).
 *  STACK_LOOK: the stack of boards (shot D, "billions") takes the film response alone; the corner shading turned
 *  the boards dark and streaky under the lyric (135 s: 63.6 before, 58.1 with ao 0.7, 64.8 film only). */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
const STACK_LOOK = { ao: 0, contact: 0 };
/** lyric line width (fraction of the frame) and size in landscape: most verse-3 lines fit on one line */
const LYRIC_W = 0.9;
const LYRIC_SCALE = 0.9;
/** sweep 10 r3, 16:9: H's line ("Winners guard the queen...") stands in the dark between A FACT ABOUT THE GAME and the
 *  board's far edge (fraction of the frame from the top). Low, it lay on the white squares and the white king, and its
 *  unsung words nearly vanished; 9:16 keeps 'low' */
const H_PLACE = 0.36;
/** 9:16 (sweep 10 round 4): the read-along's ground per shot (hud-type.ts `lyricGround`, 0..1; 0 = none). The line lay on
 *  the practice city's pale tiles (B, C), on the paper stack (D, "billions") and, worst, on the white squares and the
 *  white king of the fact board (H, "Winners guard the queen..."). A is the pawn's pale floor. `&ghground=0` shows the
 *  before */
/** 16:9 (sweep 10 round 6): the same ground under the practice city's two lines (shots B and C), from `top` of the
 *  frame's height: the unsung words lay grey on the cream blocks, and the blocks now carry buildings (v3-city.ts LOTS).
 *  It goes with the city's flag: `&ghcity=0` shows the before */
const CITY_GROUND_L = { a: /[?&]ghcity=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 0 : 0.6, top: 0.6 };
const GROUND_P: Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H', number> = { A: 0.4, B: 0.6, C: 0.6, D: 0.85, E: 0, F: 0, G: 0, H: 0.94 };
/** 16:9 (sweep 10 round 8): the same ground under the stack's line (shot D, "Billions of rounds of "don't give up," and
 *  now it's geared", 133.7-136.4): it lay on the pale paper stack and its unsung words went grey on it.
 *  `&ghground16=0` shows the before */
const STACK_GROUND_L = { a: 0.8, top: 0.66 };
/** 16:9 (sweep 10 round 9): the same ground under the cave's line (shot F, "The caveman who kept chasing ate. The one who
 *  quit? Gone.", 139.0-142.0): its unsung words lay grey on the lit ochre wall. `&ghcave16=0` shows the before.
 *  Round 9, third run: lighter, rising from higher and tinted umber (the wall's own shade): at 0.7 black from 0.66 it
 *  showed as a level grey veil across the wall's two bright pools and cut the mound flat (critic9/04-check.md) */
const CAVE_GROUND_L = { a: /[?&]ghcave16=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 0 : 0.54, top: 0.58, rgb: '30,15,5' };
/** sub-frames and shutter per shot */
const SAMPLES = 8;
const SAMPLES_FAST = 12;
/** D (billions): the camera rides the climbing stack, so its edges smeared into see-through stepped copies under the
 *  half-frame shutter (review-c No. 04 item 3, 133.6-134.0); a shorter shutter and more sub-frames (round 3) */
const SAMPLES_STACK = 16;
const STACK_SHUTTER = 0.22;
/** the city's key light: position, target, intensity, cone */
const CITY_KEY = { pos: new THREE.Vector3(-7.5, 6.0, 3.0), target: new THREE.Vector3(0.4, 0, -0.5), power: 24, angle: 0.55 };
/** shot C camera: centred between the bump and the theater (weight on the bump), offset from there */
const C_CAM = { weight: 0.5, off: new THREE.Vector3(-0.7, 6.0, 3.0), offP: new THREE.Vector3(-3.6, 6.6, 0.1) };
/** shot C: the key narrows to a pool that follows the pawn (a caper searchlight) */
const C_POOL = { offset: new THREE.Vector3(-4.5, 6.5, 2.5), power: 22, angle: 0.3, follow: 0.65 };
/** shot B camera: from the pawn at the park up to the whole map */
const B_CAM = {
  /** offsets from the pawn's start */
  from: { pos: new THREE.Vector3(1.6, 1.0, 2.2), look: new THREE.Vector3(0, 0.1, 0), fov: 34 },
  to: { pos: new THREE.Vector3(-0.3, 8.6, 3.9), look: new THREE.Vector3(-0.3, 0, -0.55), fov: 32 },
  /** portrait: looking along the map's long axis (park at the bottom, theater at the top) */
  toP: { pos: new THREE.Vector3(-5.4, 7.6, -0.45), look: new THREE.Vector3(0.1, 0, -0.45), fov: 52 },
  /** portrait starts behind the pawn on the map's long axis, so its crane is a pull up and back, not a turn */
  fromP: new THREE.Vector3(-1.7, 1.5, 0.15),
  /** (r3, mv-cam-d) the crane's length (s): 3.0 uses the shot (it lands 0.2 s before the cut); 2.4 peaked at 62 / 75
   *  px a frame (16:9 / 9:16) and then held */
  crane: 3.0,
};



type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
const SHOTS: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

interface World {
  queen: QueenSet;
  cave: CaveSet;
  want: WantSet;
  open: OpenSet;
  stack: StackSet;
  R: Rounds;
  pawn: PawnRig;
  key: Spot;
  fill: THREE.HemisphereLight;
  T: V3Times;
}
let W: World;

function shotAt(T: V3Times, t: number): Shot {
  let s: Shot = 'A';
  for (let k = 1; k < 8; k++) if (t >= T.L[k] - CUT_LEAD) s = SHOTS[k];
  return s;
}

function grade(ctx: SectionCtx) {
  const G = ctx.cin.grade;
  Object.assign(G, { bloom: GRADE.bloom, bloomRadius: GRADE.bloomRadius, halation: GRADE.halation, vignette: GRADE.vignette, grain: GRADE.grain, contrast: GRADE.contrast, saturation: GRADE.saturation });
  Object.assign(G, LOOK);
}

/** the pawn's inner light in the city shots */
const PAWN_GLOW = 1.6;

function posePawn(ctx: SectionCtx, ps: PawnState, t: number, scale: number, extra: { map?: number; mapGlow?: number } = {}) {
  W.pawn.pose({ x: ps.x, z: ps.z, yaw: ps.yaw, scale, lean: ps.lean, hurt: ps.hurt, gold: ps.gold, flash: ps.flash, visible: ps.visible, glow: PAWN_GLOW, t, ...extra }, ctx.cin.camera);
}

// ---------------------------------------------------------------- HUD helpers
const GOLD = '#FFB02A';
const RED = '#FF4A3D';
/** HUD label scale (phone legibility; hud-type.ts CALLOUT_MIN_K, was 1.5) */
const HK = CALLOUT_MIN_K;
/** the top-right readout's big line (design px; was 22) and its 9:16 baseline (was 150), with its small line at
 *  HUD_TYPE.body (hud-type.ts; was 14) */
const READOUT_BIG = 32;
const READOUT_Y_P = 170;
/** 16:9: the TASK line's row when it stands on the left, under the slate's two lines */
const READOUT_Y_LEFT = 128;
/** ITS OWN MAP's label in 9:16, from the map's centre (px at 1080 wide): the leader's foot above it, the label's left and height */
const OWN_MAP_P = { foot: 150, left: 40, up: 275 };
/** the city pins' fade-in starts this long after the practice line's first word (9:16: once the crane has passed the slate) */
const PIN_IN_LEAD = 1.05;
/** 9:16 (sweep 10 round 6): the THEATER pin waits this long instead. Sweep 8 timed PIN_IN_LEAD for a 2.4 s crane; the
 *  crane is 3.0 s since round 3 (B_CAM.crane), so the pin came in while it was still under the HUD: its chip lay on the
 *  slate's second line and then touched the TASK chip (128.45-129.4). `&ghpin=0` shows the before */
/** 9:16 (sweep 10 round 8): the PARK pin's label hangs this far under its point (design px; the pins' usual label
 *  stands 70 above). The park lies just under the read-along's second row there, and the label climbed through "got
 *  done" (129.4-130.3). 16:9 is untouched. `&ghphone=0` shows the before */
const PARK_LABEL_DY_P = /[?&]ghphone=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? -70 : 64;
/** ...and the pin leaves before the cut to shot C: it fades over this window (s before the cut), because the crane's
 *  last frames carry its ring up beside the word "done" (130.0-130.3). null keeps it to the cut */
const PARK_OUT_P: readonly [number, number] | null = PARK_LABEL_DY_P > 0 ? [0.6, 0.3] : null;
const PIN_IN_LEAD_THEATER_P = /[?&]ghpin=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? PIN_IN_LEAD : 1.9;

/** the slate (top left) at the HUD's phone size (hud-type.ts) */
function slate(ctx: SectionCtx) {
  const c = ctx.cin.hud;
  c.save();
  mono(c, HUD_TYPE.fine, 500);
  c.fillStyle = HUD.dim;
  c.fillText(SHARED.slate, 64, 64);
  c.fillStyle = HUD.bone;
  c.fillText(V3.chapter, 64, 64 + HUD_TYPE.fine * HUD_TYPE.lead);
  c.restore();
}

/** a map pin: a ring on a 3D point and a chip above it */
function pin(ctx: SectionCtx, p: THREE.Vector3, label: string, a: number, color: string, dy = -70) {
  if (a <= 0.01) return;
  const q = ctx.cin.project(p);
  if (!q.visible) return;
  noteCallout(ctx.cin.hud, q.x, q.y, 10, q.x + 30, q.y + dy, label, '', a, color, HK);
}

/** top-right readout: a big line and a small one */
function readout(ctx: SectionCtx, big: string, small: string, a: number, color = HUD.bone, o: { left?: boolean } = {}) {
  if (a <= 0.01) return;
  const c = ctx.cin.hud;
  const left = !!o.left && !ctx.cin.portrait;
  const x = left ? 64 : ctx.cin.W - 64;
  // 9:16: under the slate's two lines at their phone size (hud-type.ts; was 150); 16:9 left: under the slate
  const y = ctx.cin.portrait ? READOUT_Y_P : left ? READOUT_Y_LEFT : 70;
  c.save();
  c.globalAlpha = a;
  c.textAlign = left ? 'left' : 'right';
  mono(c, READOUT_BIG, 500);
  c.fillStyle = color;
  c.fillText(big, x, y);
  mono(c, HUD_TYPE.body, 400);
  const rows = wrapHud(c, [small], hudWrap(ctx.cin.W, ctx.cin.portrait));
  // a soft card, so the line reads over the map's paper (sweep 8: grey on tan as the crane passed under it in 9:16)
  const rw = Math.max(...rows.map((r) => c.measureText(r).width));
  const ry = y + READOUT_BIG * 1.25;
  hudBacking(c, left ? x : x - rw, ry - HUD_TYPE.body * 0.8, left ? x + rw : x, ry + (rows.length - 1) * HUD_TYPE.body * HUD_TYPE.lead + HUD_TYPE.body * 0.25, a);
  c.fillStyle = HUD.bone;
  rows.forEach((r, i) => c.fillText(r, x, ry + i * HUD_TYPE.body * HUD_TYPE.lead));
  c.restore();
}

// ---------------------------------------------------------------- shots
function shotB(ctx: SectionCtx, t: number) {
  const T = W.T;
  const R = W.R;
  const b = bTimes(T);
  R.city.group.visible = true;
  R.city2.group.visible = false;
  hideRounds(R);
  R.city.theater.rotation.y = ctx.cin.portrait ? -Math.PI / 2 : 0;
  const ps = poseRoundB(R, T, t);
  posePawn(ctx, ps, t, R.pawnScale);
  poseBulbs(R.city, t, 0.6 + 0.6 * hit(t, b.flood, 0.8));
  const P = ctx.cin.portrait;
  const u = easeInOutCubic(seg(t, T.L[1] - CUT_LEAD, T.L[1] - CUT_LEAD + B_CAM.crane));
  const to = P ? B_CAM.toP : B_CAM.to;
  const S = R.city.G.nodes[R.S];
  const fromPos = new THREE.Vector3(S.x, 0, S.z).add(P ? B_CAM.fromP : B_CAM.from.pos);
  const fromLook = new THREE.Vector3(S.x, 0, S.z).add(B_CAM.from.look);
  const { pos, look } = crane(fromPos, fromLook, to.pos, to.look, u);
  // slow drift after the crane
  const d = seg(t, T.L[1], T.L[2]);
  pos.x += d * 0.35;
  pos.y -= 0.02 * kick(t, b.flood, 0.3);
  ctx.cin.shot(pos, look, { fov: lerp(B_CAM.from.fov, to.fov, u), aperture: 0.03 * (1 - u) + 0.012, focus: pos.distanceTo(new THREE.Vector3(ps.x, 0.1, ps.z)) });
  W.key.aim(CITY_KEY.pos, CITY_KEY.target, CITY_KEY.power, CITY_KEY.angle);
}

function shotC(ctx: SectionCtx, t: number) {
  const T = W.T;
  const R = W.R;
  const c = cTimes(T);
  R.city.group.visible = true;
  R.city2.group.visible = false;
  R.trailB.set({ alpha: 0 });
  R.city.theater.rotation.y = ctx.cin.portrait ? -Math.PI / 2 : 0;
  const ps = poseRoundC(R, T, t);
  posePawn(ctx, ps, t, R.pawnScale);
  poseBulbs(R.city, t, 0.8 + 0.8 * hit(t, c.arrive, 0.8));
  // camera: a lower, closer three-quarter view over the roadblocks and the alley
  const G = R.city.G;
  const B1 = G.nodes[R.st.back1];
  const goal = G.nodes[R.T];
  const mid = new THREE.Vector3(B1.x * C_CAM.weight + goal.x * (1 - C_CAM.weight), 0, B1.z * C_CAM.weight + goal.z * (1 - C_CAM.weight));
  const P = ctx.cin.portrait;
  const u = smooth(seg(t, T.L[2] - CUT_LEAD, c.arrive + 0.4));
  const pos = P ? mid.clone().add(C_CAM.offP).add(new THREE.Vector3(0.3 * u, -0.5 * u, 0)) : mid.clone().add(C_CAM.off).add(new THREE.Vector3(0.3 * u, -0.45 * u, -0.25 * u));
  pos.y -= 0.03 * (kick(t, c.bump1, 0.2) + kick(t, c.bump2, 0.2));
  const look = mid.clone().add(P ? new THREE.Vector3(0.5, 0, 0) : new THREE.Vector3(0.2 * u, 0, -0.1));
  ctx.cin.shot(pos, look, { fov: P ? 50 : 34, aperture: 0.02, focus: pos.distanceTo(new THREE.Vector3(ps.x, 0.1, ps.z)) });
  // the searchlight pool follows the pawn (part way)
  const tgt = mid.clone().lerp(new THREE.Vector3(ps.x, 0, ps.z), C_POOL.follow);
  W.key.aim(tgt.clone().add(C_POOL.offset), tgt, C_POOL.power, C_POOL.angle);
  // (round 3: no full-frame red flash on the bumps; the pawn's own hurt glow and the camera's dip carry them)
  ctx.cin.grade.flash = 0;
}

function hudCity(ctx: SectionCtx, t: number, s: Shot) {
  const T = W.T;
  const R = W.R;
  const b = bTimes(T);
  const c = cTimes(T);
  const G = R.city.G;
  const nodeV = (n: number, y = 0.05) => new THREE.Vector3(G.nodes[n].x, y, G.nodes[n].z);
  // 16:9: on the left under the slate (sweep 8: top right it ran across the theater's marquee on the map)
  readout(ctx, '', V3.practice.task, seg(t, T.L[1], T.L[1] + 0.3) * (1 - seg(t, T.L[3], T.L[3] + 0.3)), HUD.bone, { left: true });
  if (s === 'B') {
    // the pins come in once the crane has lifted the map under the HUD (sweep 8: in 9:16 the THEATER pin crossed the
    // slate on its way up, 127.6-128.3)
    const inA = seg(t, T.L[1] + PIN_IN_LEAD, T.L[1] + PIN_IN_LEAD + 0.3);
    const cutC = T.L[2] - CUT_LEAD;
    const parkOut = ctx.cin.portrait && PARK_OUT_P ? 1 - smooth(seg(t, cutC - PARK_OUT_P[0], cutC - PARK_OUT_P[1])) : 1;
    pin(ctx, R.city.parkAt.clone().setY(0.2), V3.city.park, inA * (1 - seg(t, b.flood, b.flood + 0.3) * 0.5) * parkOut, '#7FD39A', ctx.cin.portrait ? PARK_LABEL_DY_P : -70);
    const thLead = ctx.cin.portrait ? PIN_IN_LEAD_THEATER_P : PIN_IN_LEAD;
    pin(ctx, R.city.theaterAt.clone().setY(0.45), V3.city.theater, seg(t, T.L[1] + thLead, T.L[1] + thLead + 0.3), GOLD);
    // the reward, on "rewarded"
    const mid = R.goldB.at(R.goldB.len * 0.86);
    const q = ctx.cin.project(new THREE.Vector3(mid.x, 0.02, mid.z));
    const ra = seg(t, b.flood + 0.1, b.flood + 0.3);
    // the label sits in the dark above the map's top edge side, never on the blocks' paper
    if (q.visible) noteCallout(ctx.cin.hud, q.x, q.y, 14, q.x + (ctx.cin.portrait ? 60 : 130), q.y - (ctx.cin.portrait ? 150 : 120), V3.practice.reward.label, V3.practice.reward.sub, ra, GOLD, HK);
  } else {
    const wm = R.win.at(R.win.len * 0.3);
    const p5 = ctx.cin.project(new THREE.Vector3(wm.x, 0.02, wm.z));
    const a5 = seg(t, c.arrive + 0.3, c.arrive + 0.5);
    if (p5.visible) noteCallout(ctx.cin.hud, p5.x, p5.y, 16, p5.x - 90, p5.y - 120, V3.roadblock.thick.label, V3.roadblock.thick.sub, a5, GOLD, HK);
  }
  void nodeV;
}

function shotA(ctx: SectionCtx, t: number, sub: { k: number; n: number }) {
  const T = W.T;
  W.open.group.visible = true;
  W.key.light.intensity = 0;
  W.fill.intensity = 0.03;
  const op = poseOpen(W.open, T, t, sub);
  W.pawn.pose({ x: 0, z: 0, yaw: 0.4, scale: 0.55, glow: op.glow, flash: op.flash, t }, ctx.cin.camera);
  const cam = cameraOpen(T, t, ctx.cin.portrait);
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, roll: cam.roll, focus: cam.focus, aperture: 0.035 });
  // the projector running backwards: a faint, slow breathing of the light (round 3: was an 18 Hz flicker)
  ctx.cin.grade.exposure = 1 + PROJECTOR_FLICKER.amp * (0.6 * Math.sin(t * PROJECTOR_FLICKER.hz * 2 * Math.PI) + 0.4 * Math.sin(t * PROJECTOR_FLICKER.hz * 3.7 + 1.3)) * (1 - seg(t, T.w.from - 0.4, T.w.from));
  ctx.cin.grade.vignette = 0.6;
}

/** shot E: the pawn's map folds away from E_MAP_FOLD[0] s after the line starts to E_MAP_FOLD[1] s after "succeed";
 *  the focus racks from the pawn to the title from E_RACK[0] s before "succeed" to E_RACK[1] s after */
const E_MAP_FOLD = [0.25, -0.05] as const;
const E_RACK = [0.15, 0.45] as const;
/** the skyline's windows start at E_WINDOWS[0] of full and come up from [1] s after the line starts to [2] s after
 *  "succeed" */
const E_WINDOWS = [0.3, 0.2, 0.6] as const;
/** city 2 (night): a cool key */
const NIGHT_KEY = { pos: new THREE.Vector3(-6.5, 6.5, 3.5), target: new THREE.Vector3(0.3, 0, -0.6), power: 24, angle: 0.62, color: 0xb8ccff };

function shotE(ctx: SectionCtx, t: number) {
  const T = W.T;
  const R = W.R;
  const e = eTimes(T);
  R.city2.group.visible = true;
  const ps = poseRoundE(R, T, t);
  // its map is lit behind it in the close, and folds away as the crane lifts (seen from above it was a stray
  // see-through box over the lyric; sweep 7 pass 3)
  const fold = smooth(seg(t, T.L[4] + E_MAP_FOLD[0], T.w.succeed + E_MAP_FOLD[1]));
  posePawn(ctx, ps, t, 0.36, { map: 1 - fold, mapGlow: ps.mapGlow });
  poseBulbs(R.city2, t, 1 + hit(t, e.arrive, 0.8));
  // the skyline's windows: dim (soft bokeh) in the close, full as the crane lifts to the whole city
  if (R.city2.windowMat && R.city2.windowColor) R.city2.windowMat.color.copy(R.city2.windowColor).multiplyScalar(E_WINDOWS[0] + (1 - E_WINDOWS[0]) * smooth(seg(t, T.L[4] + E_WINDOWS[1], T.w.succeed + E_WINDOWS[2])));
  poseWant(W.want, T, t, ctx.cin.portrait, wideCam(R, ctx.cin.portrait).pos);
  const cam = cameraWant(R, T, t, ctx.cin.portrait);
  cam.pos.y -= 0.02 * (kick(t, T.w.succeed, 0.2) + kick(t, T.w.want, 0.25));
  // focus: the pawn, then a rack to the title as TRAIN FOR SUCCESS lands (it was soft all shot)
  const rack = smooth(seg(t, T.w.succeed - E_RACK[0], T.w.succeed + E_RACK[1]));
  const fPawn = cam.pos.distanceTo(new THREE.Vector3(ps.x, 0.2, ps.z));
  const fTitle = cam.pos.distanceTo(W.want.group.getWorldPosition(new THREE.Vector3()));
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: 0.02, focus: fPawn + (fTitle - fPawn) * rack });
  W.key.aim(NIGHT_KEY.pos, NIGHT_KEY.target, NIGHT_KEY.power, NIGHT_KEY.angle);
  W.key.light.color.set(NIGHT_KEY.color);
}

function shotF(ctx: SectionCtx, t: number) {
  const T = W.T;
  W.cave.group.visible = true;
  W.pawn.pose({ x: 0, z: 0, yaw: 0, scale: 0.4, visible: false, t }, ctx.cin.camera);
  poseCaveF(W.cave, T, t);
  const cam = cameraCaveF(T, t, ctx.cin.portrait);
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: 0.025, focus: cam.pos.distanceTo(cam.look) });
  ctx.cin.scene.background = new THREE.Color('#050302');
  ctx.cin.grade.vignette = 0.62;
  ctx.cin.grade.saturation = 1.08;
}

function shotG(ctx: SectionCtx, t: number) {
  const T = W.T;
  W.cave.group.visible = true;
  const g = poseCaveG(W.cave, T, t, ctx.cin.portrait);
  // the pawn runs beside him (a hop in step with his stride)
  const hop = Math.abs(Math.sin(g.ph)) * 0.05;
  W.pawn.pose({ x: g.pawnX, y: hop, z: g.pawnZ, yaw: Math.PI / 2, scale: 0.62, glow: PAWN_GLOW, lean: 0.8, t }, ctx.cin.camera);
  const cam = cameraCaveG(T, t, ctx.cin.portrait);
  cam.pos.y -= 0.02 * kick(t, T.w.doesnt2, 0.2);
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: 0.03, focus: cam.pos.distanceTo(new THREE.Vector3(0, 0.5, 0.35)) });
  W.key.aim(new THREE.Vector3(-1.5, 5.5, 4.5), new THREE.Vector3(0, 0.3, 0.3), 9, 0.6);
  ctx.cin.scene.background = new THREE.Color('#050302');
  ctx.cin.grade.vignette = 0.55;
}

function shotH(ctx: SectionCtx, t: number, sub: { k: number; n: number }) {
  const T = W.T;
  W.queen.group.visible = true;
  W.pawn.pose({ x: 0, z: 0, yaw: 0, scale: 0.4, visible: false, t }, ctx.cin.camera);
  poseQueen(W.queen, T, t, sub, ctx.cin.portrait);
  const cam = cameraQueen(T, t, ctx.cin.portrait);
  // "Settle." lands like a gavel: one dip, settling
  cam.pos.y -= 0.05 * kick(t, T.w.settle, 0.12);
  // (a shallower aperture than r3's 0.022, with the focus further back: the titles behind the board stay readable)
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: QUEEN_APERTURE, focus: cam.pos.distanceTo(new THREE.Vector3(0.1, 0.1, -0.6)) });
  W.fill.intensity = 0.0;
  ctx.cin.grade.vignette = 0.6;
  // (round 3: no full-frame red flash on "game"; the board's red light carries it)
  ctx.cin.grade.flash = 0;
}

/** shot H: the depth of field (the titles stand behind the board) */
const QUEEN_APERTURE = 0.009;

/** stack key light */
const STACK_KEY = { pos: new THREE.Vector3(-3.5, 7.5, 3.0), power: 16, angle: 0.55 };
const STACK_APERTURE = 0.008;
/** sweep 10 r3, 9:16: the pawn's own map starts to unfold this long after "now" (s). It unfolded from the pawn's head
 *  as BILLIONS began to lift, so for its first frames it sat on the title's "LI" as a small blue tag; 16:9's title
 *  stands to the side and keeps 0 */
const MAP_DELAY_P = 0.16;

function shotD(ctx: SectionCtx, t: number) {
  const T = W.T;
  const S = W.stack;
  S.group.visible = true;
  poseStack(S, t);
  const top = stackTop(S, Math.max(t, T.w.now));
  const show = t >= T.w.now - 0.05;
  const md = ctx.cin.portrait ? MAP_DELAY_P : 0;
  const map = seg(t, T.w.now + md, T.w.now + md + 0.45);
  W.pawn.pose({ x: 0.0, y: top, z: 0.0, yaw: 0.35, scale: 0.42, glow: PAWN_GLOW, flash: hit(t, T.w.now, 0.25), gold: 0.4 * hit(t, T.w.now, 0.6), map, mapGlow: hit(t, T.w.geared, 0.5), visible: show, t }, ctx.cin.camera);
  const cam = cameraStack(S, T, t, ctx.cin.portrait);
  // (a small aperture: the racing counter stands well off the focus plane)
  ctx.cin.shot(cam.pos, cam.look, { fov: cam.fov, aperture: STACK_APERTURE, focus: cam.pos.distanceTo(cam.look) });
  W.key.aim(STACK_KEY.pos.clone().setY(STACK_KEY.pos.y + top), new THREE.Vector3(0, top * 0.6, 0), STACK_KEY.power, STACK_KEY.angle);
  // (round 3: no full-frame flash on the cut in; the pawn's own glint on "now" is the accent)
  ctx.cin.grade.flash = 0;
}

function hudStack(ctx: SectionCtx, t: number) {
  const T = W.T;
  // (portrait: the BILLIONS headline takes the top of the frame, so the readout steps aside)
  const out = ctx.cin.portrait ? 1 - seg(t, T.w.now, T.w.now + 0.25) : 1;
  readout(ctx, '', V3.stack.cities, seg(t, T.L[3], T.L[3] + 0.2) * out);
  // its own map
  const mc = W.pawn.mapCard;
  if (mc.visible) {
    const p = ctx.cin.project(mc.getWorldPosition(new THREE.Vector3()));
    const a = seg(t, T.w.geared - 0.1, T.w.geared + 0.1);
    // 9:16: no room beside the map, so the label stands between the headline and the map (sweep 8: it lay on the map's roads)
    if (p.visible) {
      if (ctx.cin.portrait) noteCallout(ctx.cin.hud, p.x, p.y - OWN_MAP_P.foot, 14, p.x - OWN_MAP_P.left, p.y - OWN_MAP_P.up, V3.stack.ownMap.label, V3.stack.ownMap.sub, a, HUD.blue, HK);
      else noteCallout(ctx.cin.hud, p.x + 40, p.y, 30, p.x + 170, p.y - 70, V3.stack.ownMap.label, V3.stack.ownMap.sub, a, HUD.blue, HK);
    }
  }
}

/** MORE CHILDREN's ring: which painted figure (2..5 are the children, in the order they appear) and how far up its
 *  half height (the chest) */
const KIDS_RING = 3;
const KIDS_RING_UP = 0.15;

function hudCave(ctx: SectionCtx, t: number) {
  const T = W.T;
  readout(ctx, V3.cave.caption, '', seg(t, T.L[5] + 0.1, T.L[5] + 0.3), '#E3A35A');
  // the figures' world points on the wall (sweep 9: v was mapped over 4.6, not the wall's 7, so the ring meant for
  // the children landed on the man lying down a beat before NO DESCENDANTS did)
  const fig = W.cave.wallMat.uniforms.uFig.value as THREE.Vector4[];
  // MORE CHILDREN rings the second child (the first two are painted by the time the label is up), on his chest
  const kids = fig[KIDS_RING];
  const a1 = seg(t, T.w.ate + 0.35, T.w.ate + 0.5);
  const p1 = ctx.cin.project(wallPoint(kids.x, kids.y).add(new THREE.Vector3(0, KIDS_RING_UP * figHalfH(kids.z), 0)));
  if (p1.visible) noteCallout(ctx.cin.hud, p1.x, p1.y, 22, p1.x - 60, p1.y - 130, V3.cave.kids.label, V3.cave.kids.sub, a1, '#E3A35A', HK);
  const a2 = seg(t, T.w.gone, T.w.gone + 0.15);
  const p2 = ctx.cin.project(wallPoint(LAZY_U, LAZY_V));
  if (p2.visible) noteCallout(ctx.cin.hud, p2.x, p2.y, 26, p2.x + 120, p2.y - 110, V3.cave.none.label, V3.cave.none.sub, a2, RED, HK);
}

function hudQueen(ctx: SectionCtx, t: number) {
  const T = W.T;
  const g = W.queen.game.group;
  const at = (name: string, y = 0.6) => {
    const v = new THREE.Vector3(name.charCodeAt(0) - 97 - 3.5, y, 3.5 - (Number(name[1]) - 1));
    return ctx.cin.project(g.localToWorld(v));
  };
  const a3 = seg(t, T.w.game - 0.25, T.w.game - 0.1) * (1 - seg(t, T.w.player + 0.1, T.w.player + 0.3));
  const p3 = at('d4', 0.8);
  if (p3.visible) noteCallout(ctx.cin.hud, p3.x, p3.y, 20, p3.x - 130, p3.y + 60, V3.queen.ghost.label, V3.queen.ghost.sub, a3, RED, HK);
}

function blank(ctx: SectionCtx) {
  W.R.city.group.visible = false;
  W.R.city2.group.visible = false;
  W.pawn.group.visible = false;
  ctx.cin.shot({ x: 0, y: 1, z: 6 }, { x: 0, y: 0, z: 0 }, { fov: 40 });
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  // the rewind's streaks and the raining cards get more sub-frames for smooth blur
  samples: (_ctx, t) => (!W ? SAMPLES : shotAt(W.T, t) === 'D' ? SAMPLES_STACK : shotAt(W.T, t) === 'A' ? SAMPLES_FAST : SAMPLES),
  shutter: (_ctx, t) => (W && shotAt(W.T, t) === 'D' ? STACK_SHUTTER : 0.5),
  async setup(ctx) {
    const t0 = performance.now();
    enableShadows(ctx.cin);
    const T = v3Times(ctx);
    const font = await paperFont();
    const R = buildRounds(font);
    ctx.group.add(R.city.group, R.city2.group);
    const pawn = new PawnRig(R.city2.mapTexture);
    ctx.group.add(pawn.group);
    const key = new Spot(ctx.group, { intensity: CITY_KEY.power, angle: CITY_KEY.angle, penumbra: 0.9, soft: 5, near: 2, far: 30, mapSize: 2048 });
    const fill = new THREE.HemisphereLight(0x9fb4d8, 0x2a1d12, 0.06);
    ctx.group.add(fill);
    const open = buildOpen(font, ctx.group);
    const stack = buildStack(ctx.group, T, ctx.cin.portrait);
    // let the counter's first layout finish now: a setText during a layout in flight can miss the frame (kit race)
    await whenSynced(stack.number);
    const want = buildWant(font, R.city2.group, R, ctx.cin.portrait);
    const cave = buildCave(font, ctx.group);
    const queen = buildQueen(font, ctx.group, ctx.cin.renderer, T);
    fixEnv(ctx.group, 0.3);
    W = { queen, cave, want, open, stack, R, pawn, key, fill, T };
    console.warn(`[gh v3] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  prepare(ctx, t) {
    if (!W) return;
    const n = stackCount(W.stack, W.T, t);
    const str = n === null ? V3.stack.final : V3.stack.count(n.toLocaleString('en-US'));
    setText(W.stack.number, str);
    poseNumber(W.stack, W.T, t, str, ctx.cin.portrait, ctx.cin.W / ctx.cin.H);
  },
  update(ctx, sub) {
    const t = sub.t;
    // the shot is chosen by the FRAME time: a frame's sub-frames never straddle a cut (no double exposure)
    const s = shotAt(W.T, sub.frameT);
    grade(ctx);
    ctx.cin.scene.background = new THREE.Color(PAL.ink);
    W.pawn.group.visible = true;
    W.open.group.visible = false;
    W.R.city.group.visible = W.R.city2.group.visible = false;
    W.stack.group.visible = false;
    W.cave.group.visible = false;
    W.queen.group.visible = false;
    W.key.light.color.set(0xfff1d8);
    W.key.light.intensity = 0;
    W.open.key.light.intensity = 0;
    W.open.rim.intensity = s === 'A' ? 2.5 : 0;
    W.fill.intensity = 0.06;
    if (s === 'A') shotA(ctx, t, sub);
    else if (s === 'B') shotB(ctx, t);
    else if (s === 'C') shotC(ctx, t);
    else if (s === 'D') {
      shotD(ctx, t);
      Object.assign(ctx.cin.grade, STACK_LOOK);
    }
    else if (s === 'E') shotE(ctx, t);
    else if (s === 'F') shotF(ctx, t);
    else if (s === 'G') shotG(ctx, t);
    else if (s === 'H') shotH(ctx, t, sub);
    else blank(ctx);
  },
  hud(ctx, t) {
    const s = shotAt(W.T, t);
    // 9:16: the read-along's ground, under every other HUD mark
    if (ctx.cin.portrait) lyricGround(ctx.cin.hud, ctx.cin.W, ctx.cin.H, GROUND_P[s]);
    else if (s === 'B' || s === 'C') lyricGround(ctx.cin.hud, ctx.cin.W, ctx.cin.H, CITY_GROUND_L.a, CITY_GROUND_L.top);
    else if (s === 'D' && GROUND_L_ON) lyricGround(ctx.cin.hud, ctx.cin.W, ctx.cin.H, STACK_GROUND_L.a, STACK_GROUND_L.top);
    else if (s === 'F') lyricGround(ctx.cin.hud, ctx.cin.W, ctx.cin.H, CAVE_GROUND_L.a, CAVE_GROUND_L.top, CAVE_GROUND_L.rgb);
    frameMarks(ctx.cin.hud, ctx.cin.W, ctx.cin.H, 0.5);
    slate(ctx);
    if (s === 'B' || s === 'C') hudCity(ctx, t, s);
    if (s === 'D') hudStack(ctx, t);
    if (s === 'F') hudCave(ctx, t);
    if (s === 'H') hudQueen(ctx, t);
    if (s === 'E') readout(ctx, V3.want.newCity, '', seg(t, W.T.L[4], W.T.L[4] + 0.2) * (1 - seg(t, W.T.w.succeed, W.T.w.succeed + 0.3)), HUD.blue);
    if (s === 'A') readout(ctx, V3.open.rewind, '', seg(t, W.T.w.nobody, W.T.w.nobody + 0.2) * (1 - seg(t, W.T.w.website + 0.6, W.T.w.website + 0.9)), HUD.blue);
  },
  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = W ? shotAt(W.T, t) : 'A';
    // shot A: the pawn stands low in the room, so the words sit just under it
    const place = s === 'A' && !P ? 0.9 : s === 'H' && !P ? H_PLACE : 'low';
    return { place, theme: 'night', width: P ? 0.88 : LYRIC_W, scale: P ? 1 : LYRIC_SCALE };
  },
};
export default section;
