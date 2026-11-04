import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, hash, hit, clamp01 } from '../../../kit/anim.ts';
import { kickAt, kickDip } from './kick.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, DAME_POSES, LEAF_IN, leafInShift } from '../../../heroes/hc-office.ts';
import { LetterPile, Tally, letterReady } from '../../../heroes/hc-letter.ts';
import { Silhouette, type Sitter } from '../../../heroes/hc-silhouette.ts';
import { Theatre, PAINT } from '../../../heroes/hc-theatre.ts';
import { Cabinet } from '../../../heroes/hc-cabinet.ts';
import { VOICES } from '../look.ts';
import { CHORUS, FINAL, PATTER, V2, V3, V4 } from '../copy.ts';
import { finalTimes, type FinalTimes, FINAL_LINE } from './final-time.ts';
import { lineTalk, merge, type Talk } from './speech.ts';
import { dameAct } from './dame-act.ts';
import { minJerk } from '../../../kit/motion.ts';
import { wallCaster } from './coda-light.ts';
import { PLACE } from './v4-set.ts';

/**
 * FINAL CHORUS · 136.8–146.9 · "We would not be its favorite things!" ×2, everyone (builder E).
 * Storyboard: docs/storyboard-07.md (FINAL CHORUS). Book: the pets section's line that names the
 * chapter, "We would not be its favorite things, among all things it could create."
 *
 * Shots (chosen by frame time, keyed to the sung words in final-time.ts):
 *   A  136.8 → "We"²-B_LEAD   the full company: the paper chorus on the toy stage in the footlights,
 *                             the debunker's shadow flinging her arm on the wall, and every letter of the
 *                             film lifting off the desk in a slow swirl, rising round the open MACHINE
 *                             door (swung into the office, as in chorus D; the swirl flows round its leaf)
 *                             toward the cabinet of ITS FAVOURITE THINGS, which lights them from
 *                             behind; the camera cranes up with them     "We would not be its favorite things!"
 *   B  → 146.9                the empty HUMANITY plinth in close-up as the last letters settle around
 *                             it; the button chord flashes the cabinet; its light sinks toward the
 *                             coda's dark                                 "We would not be its favorite things!"
 * Words: copy.ts FINAL (+ the film's hopes from V2–V4, PATTER, CHORUS). Word times:
 * final-time.ts. Edit map: ../EDIT.md (FINAL + CODA).
 */

// ---------------------------------------------------------------- tweakables
/** B starts this long before the second "We" */
const B_LEAD = 0.35;
/** A: the letters lift off over this window from the section's start (the orchestra's swell) */
const LIFT_FROM = 0.15;
const LIFT_SPREAD = 2.2;
/** A: how many letters rise, their size (× a real envelope) */
const SWIRL_N = 110;
const SWIRL_SCALE = 0.46;
/** A: they gather into a vortex round the open doorway: its axis (in front of the door), the
 *  orbit radii (m: a hollow ring, so the cabinet shows through the middle), climb (m/s), turn (rad/s) */
const AXIS = new THREE.Vector3(OFFICE.door.x, 0, OFFICE.wallZ + 0.78);
const ORBIT_R = [0.5, 0.92] as const;
const CLIMB = [0.1, 0.26] as const;
const TURN = [0.55, 1.0] as const;
/** A: a few letters swing out wide, passing close to the camera (fraction of all) */
const WIDE = 0.14;
/** A: every orbit keeps this far in front of the wall (m; the wide letters' ellipse used to dip behind it) */
const WALL_MARGIN = 0.12;
/** the MACHINE door swings into the office, toward us (hc-office `doorIn`, `LEAF_IN`), as in chorus D (chorus.ts
 *  `DOOR_IN`). Sweep 7: swung away (`LEAF_OPEN`), the leaf stood inside the cabinet's left side, from its front face to
 *  its back (the cabinet is 0.4 m behind the doorway, inside the 0.86 m leaf's sweep) */
const DOOR_IN = true;
/** A: the swirl flows round the swung-in leaf (`clearLeaf`): near the leaf's line, every letter is held in front of its
 *  free end. `gap` (m) is the clearance kept from the leaf's centre plane and its free edge (half the leaf's 45 mm, a
 *  letter's half-diagonal 66 mm, 20 mm to spare), `spread` (m) how far either side of the leaf the flow bends (wide, so
 *  a letter swings out round the door's edge over about a second, never a jink), `soft` (m) how gently a letter meets
 *  that front (a smooth ramp, never a kink), `fadeY` (m) over which height above the leaf's top the flow is free again */
const LEAF_CLEAR = { gap: 0.11, spread: 0.7, soft: 0.4, fadeY: 0.3 };
/** A: from the desk into the orbit over this long (s) */
const GATHER = 1.3;
/** B: letters falling past the plinth, and those that glide onto the shelf around it */
const FALL_N = 46;
const SHELF_N = 7;
/** B: the fallers keep clear of the lens and of the museum spot's near beam (sweep 7, critic-i #1: in 9:16 a letter
 *  fluttering a few cm past the spot's lamp, ~0.3 m from the lens, bloomed into a white square a third of the frame
 *  wide; 16:9 milder). In plan, each faller's line of fall moves out to `lens` (m; [16:9, 9:16], the same size in frame
 *  at each aspect's lens) from B's camera at its closest, then sideways out of the beam's wedge (half-width `spread` x
 *  the distance along it + `side` for the flutter and the letter's size, + up to `scatter` so they don't line its edge)
 *  from the lamp to `reach` (m) along it, and at least `lamp` (m) from the lamp itself (hc-cabinet beamWorld). Last, a
 *  faller's line keeps `door` (m: its flutter 0.06 + a letter's half-diagonal 0.036 + 1 cm) inside the open cabinet's
 *  folded glass doors (hc-cabinet doorsWorld; sweep 7: the bi-fold doors stand at the case's sides, and the leftmost
 *  fallers grazed the left one, out of frame); the shelf's gliders start their flight in that far inside too */
const FALL_CLEAR = { lens: [0.3, 0.42], reach: 0.55, spread: 0.26, side: 0.1, scatter: 0.08, lamp: 0.16, door: 0.106 };
/** B: the shelf's gliders come to rest clear of the plinths on the empty one's shelf: `plinth` = a plinth base's radius
 *  (m at the 2 m cabinet; hc-cabinet's plinth profile), `gap` = a letter's half-diagonal 0.036 + 5 mm (m); a glider
 *  whose rest would touch a base settles in front of it instead (sweep 7: gliders 4 and 5 lay against the crystal's
 *  and the sphere's plinth bases, 4 at the 16:9 frame's left edge) */
const GLIDE_CLEAR = { plinth: 0.052, gap: 0.041 };
/** B: the button chord lands this long after "things!"² ends; the cabinet sinks to dark over the tail */
const BUTTON_LAG = 0.12;
const SINK = 0.9;
/** B: the camera's dip on the button chord (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a 3 mm shake
 *  at full on the chord's frame) */
const BUTTON_DIP = 0.0025;
/** B: the camera on the empty plinth: aimed aimH (m) over its top, from off (m), a slow push of B_PUSH over the shot.
 *  9:16 (sweep 7): closer and lower, the plinth two thirds down with the museum spot's pool on the velvet behind it, the
 *  shelf above out of the frame's top (it was 0.98 m off at 44°, the plinth a small thing at the foot of a frame of
 *  flat velvet under the upper shelf's glare) */
const B_CAM = { aimH: 0.035, off: new THREE.Vector3(0.06, 0.13, 0.62), fov: 30 };
const B_CAM_P = { aimH: 0.1, off: new THREE.Vector3(0.04, 0.05, 0.78), fov: 40 };
const B_PUSH = new THREE.Vector3(-0.015, -0.03, -0.12);
/** B: the pale spot on the empty plinth (× builder C's empty) */
const EMPTY_SPOT = 0.14;
/** B: the museum spot on the empty plinth (hc-cabinet BEAM, `beam`): it rises over this long from B's cut, and keeps
 *  this share of itself as the cabinet sinks, so the lit empty place is the last thing left (sweep 7: B was the empty
 *  plinth on flat, defocused blue velvet) */
const BEAM_RISE = 0.9;
const BEAM_SINK = 0.45;
/** the company on the toy stage: who, where (stage-local x), height (m, theatre-local) */
const COMPANY: { kind: Sitter; x: number; h: number; hat?: boolean; facing?: 1 | -1 }[] = [
  { kind: 'man', x: -0.2, h: 0.15, hat: true },
  { kind: 'woman', x: -0.12, h: 0.13 },
  { kind: 'child', x: -0.05, h: 0.085 },
  { kind: 'youth', x: 0.03, h: 0.14 },
  { kind: 'woman', x: 0.11, h: 0.13 },
  { kind: 'man', x: 0.19, h: 0.14 },
];
/** the cabinet behind the door: where builder C places it (v4-set.ts PLACE, read-only) */
const CAB_AT = PLACE.cabinet;
const CAB_H = PLACE.cabinetH;
/** A: where the crane settles (16:9 / 9:16): right of the theatre, on the doorway and the swirl */
const SWIRL_CAM = { l: new THREE.Vector3(0.88, 0.5, 1.45), p: new THREE.Vector3(0.62, 0.55, 2.3) };
/** A: the stage view cuts to the swirl this long before "We" (the polish pass: it was a 1.6 s crane across the
 *  room that whipped at ~130 px a frame); the stage view pushes in STAGE_PUSH of the way meanwhile */
const SWIRL_CUT = 0.06;
const STAGE_PUSH = 0.18;
/** A (9:16): how much of the frame's width the stage opening fills before the cut to the swirl, the aim's height
 *  (a fraction of the opening's) and how far the lens sits above it (m): looking a little down, so the limelit
 *  header's letters stay above the frame from the first frame and the letter-strewn desk fills the bottom (at lift
 *  0.03 THE THEATRE OF PROOFS showed cut at both sides along the top until the push lifted it out, 136.9-137.8) */
const STAGE_AIM_P = -0.06;
const STAGE_LIFT_P = 0.24;
const STAGE_FILL_P = 1.08;
/** A: before the first "We" the company draws breath: each figure rocks back BREATH rad and settles, a beat
 *  apart (BREATH_STEP s), led by BREATH_LEAD s */
const BREATH = { amp: 0.045, lead: 0.75, step: 0.07, dur: 0.9 };
/** A: the slow push on the swirl (m) and the lens's aperture on it */
const SWIRL_PUSH = 0.22;
const SWIRL_AP = 0.014;
/** A: the dame's limelight and the footlights fall to this as the swirl takes the frame */
const SECONDARY = 0.2;
/** the debunker's shadow on the wall (builder A's DameState x) */
const DAME_X = OFFICE.door.x - OFFICE.door.w / 2 - 0.55;
/** the proscenium's brightness in the limelight (hc-theatre face): the header lit but legible (review r2) */
const THEATRE_FACE = 0.45;
/** her two lines with the company (speech.ts) */
let DAME_TALK: Talk;
/** grade */
const GRADE = { exposure: 0.92, vignette: 0.45, bloom: 0.36 };
/** A: the toy stage's footlights */
const FOOT = 0.32;
/** A: the stage close-up's exposure (× GRADE.exposure) before the crane opens it up */
const STAGE_EXPOSURE = 0.72;
/** A: the stage's own key (builder B's warm spot in the flies): the company read black against the lit backdrop */
const STAGE_KEY = 0.38;

// ---- the film's hopes, on the letters (every letter of the film): copy.ts V2–V4, PATTER, CHORUS
const HOPES = [V2.card.hope, V3.card.hope, V4.card.hope, PATTER.moral.hope, PATTER.valentine.hope, ...CHORUS.copes].slice(0, 16);

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B';
interface World {
  office: HcOffice;
  theatre: Theatre;
  company: Silhouette[];
  cab: Cabinet;
  swirl: LetterPile;
  fall: LetterPile;
  tally: Tally;
  rest: { pos: THREE.Vector3; yaw: number }[];
}
let W: World;
let T: FinalTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const shotAt = (t: number): Shot => (t < T.we2 - B_LEAD ? 'A' : 'B');
/** A: the crane from the stage to the swirl (0 → 1), done by the first words */
const craneK = (t: number) => (t >= T.we - SWIRL_CUT ? 1 : 0);
const buttonAt = () => T.things2End + BUTTON_LAG;

// ---------------------------------------------------------------- the swirl (pure functions of t)
/** the swung-in leaf in plan (hc-office: hinged on the doorway's left edge, 10 mm behind the wall's face, rotation.y =
 *  -LEAF_IN, turned about its room-face corner, so its centre-plane hinge line moves by leafInShift): the hinge, the
 *  leaf's direction from it, its length and its top */
const LEAF_SHIFT = leafInShift(-LEAF_IN);
const LEAF = { hx: OFFICE.door.x - OFFICE.door.w / 2 + LEAF_SHIFT.x, hz: OFFICE.wallZ - 0.01 + LEAF_SHIFT.z, dx: Math.cos(LEAF_IN), dz: Math.sin(LEAF_IN), len: OFFICE.door.w, top: OFFICE.floorY + OFFICE.door.h };
/** moves p (in place) along the leaf, in front of its free end, when it is near the leaf's line (LEAF_CLEAR). A floor
 *  over the distance along the leaf, L + gap within `gap` of the leaf's line, easing to nothing `spread` beyond it and
 *  above the leaf's top; a letter behind that floor is carried forward onto it by a smooth ramp. Away from the leaf
 *  (and on the desk) it is exactly the identity */
function clearLeaf(p: THREE.Vector3) {
  const { gap, spread, soft, fadeY } = LEAF_CLEAR;
  const qx = p.x - LEAF.hx;
  const qz = p.z - LEAF.hz;
  // along the leaf from the hinge, and across it
  const s = qx * LEAF.dx + qz * LEAF.dz;
  const r = qx * LEAF.dz - qz * LEAF.dx;
  const floor = (LEAF.len + gap) * (1 - smooth((Math.abs(r) - gap) / spread)) * (1 - smooth((p.y - LEAF.top - gap) / fadeY));
  const under = floor - s;
  const push = under <= -soft ? 0 : under >= soft ? under : (under + soft) ** 2 / (4 * soft);
  p.x += LEAF.dx * push;
  p.z += LEAF.dz * push;
  return p;
}
/** where letter i lies on the desk before it lifts (the chorus's avalanche, scattered) */
function restOf(i: number) {
  const x = -0.7 + 1.45 * hash(i * 3.17 + 1);
  const z = -0.28 + 0.56 * hash(i * 5.31 + 2);
  return { pos: V(x, 0.006 + 0.0012 * (i % 7), z), yaw: (hash(i * 7.7) - 0.5) * 2.4 };
}
function swirlPose(t: number, i: number) {
  const lift = T.t0 + LIFT_FROM + LIFT_SPREAD * hash(i * 1.93 + 4);
  const r = W.rest[i];
  const u = t - lift;
  if (u <= 0) return { pos: r.pos, yaw: r.yaw, tiltX: 0, tiltZ: 0, flip: 0, scale: SWIRL_SCALE, show: 1 };
  const wide = hash(i * 8.3 + 2) < WIDE;
  const R = wide ? lerp(1.1, 1.6, hash(i * 6.7)) : lerp(ORBIT_R[0], ORBIT_R[1], hash(i * 6.7));
  const y0 = 0.05 + 0.5 * hash(i * 2.2 + 5);
  const y = y0 + lerp(CLIMB[0], CLIMB[1], hash(i * 2.71 + 9)) * u + 0.012 * u * u;
  const a = hash(i * 9.1) * Math.PI * 2 + u * lerp(TURN[0], TURN[1], hash(i * 4.3)) * (wide ? 0.6 : 1);
  // (an ellipse flattened toward the wall, so no letter passes through it)
  const orbit = V(AXIS.x + Math.cos(a) * R, y, AXIS.z + Math.sin(a) * Math.min(R * 0.6, AXIS.z - OFFICE.wallZ - WALL_MARGIN));
  // off the desk and into the orbit
  const e = smooth(clamp01(u / GATHER));
  const pos = r.pos.clone().lerp(orbit, e);
  pos.y += Math.sin(Math.PI * e) * 0.08;
  if (DOOR_IN) clearLeaf(pos);
  return {
    pos,
    yaw: lerp(r.yaw, -a + Math.PI / 2, e),
    tiltX: e * (0.9 + 0.45 * Math.sin(u * 2.1 + i)),
    tiltZ: e * 0.5 * Math.sin(u * 1.6 + i * 1.3),
    flip: e * (0.5 + 0.5 * Math.sin(u * 1.1 + i * 0.7)),
    scale: SWIRL_SCALE,
    show: 1,
  };
}

/** B: a faller's plan position (x, z) moved clear of the lens and the museum spot's near beam (FALL_CLEAR) */
function clearFall(x: number, z: number, j: number, lens: THREE.Vector3, P: boolean): [number, number] {
  const dx = x - lens.x;
  const dz = z - lens.z;
  const d = Math.hypot(dx, dz);
  const near = FALL_CLEAR.lens[P ? 1 : 0];
  if (d < near) {
    x = lens.x + (dx * near) / Math.max(d, 1e-4);
    z = lens.z + (dz * near) / Math.max(d, 1e-4);
  }
  const b = W.cab.beamWorld();
  if (!b) return [x, z];
  const al = Math.hypot(b.aim.x - b.from.x, b.aim.z - b.from.z);
  const ax = (b.aim.x - b.from.x) / al;
  const az = (b.aim.z - b.from.z) / al;
  const qx = x - b.from.x;
  const qz = z - b.from.z;
  // along the beam and across it (plan)
  const s = qx * ax + qz * az;
  const r = -qx * az + qz * ax;
  if (s <= -FALL_CLEAR.lamp || s >= FALL_CLEAR.reach) return [x, z];
  const half = Math.max(FALL_CLEAR.spread * Math.max(s, 0) + FALL_CLEAR.side, Math.sqrt(Math.max(0, FALL_CLEAR.lamp ** 2 - s * s)));
  if (Math.abs(r) >= half) return [x, z];
  const r2 = (r < 0 ? -1 : 1) * (half + FALL_CLEAR.scatter * hash(j * 8.7 + 2));
  return [b.from.x + ax * s - az * r2, b.from.z + az * s + ax * r2];
}

/** B: a letter's plan x kept FALL_CLEAR.door inside the folded doors' inner faces where they stand (doors:
 *  cab.doorsWorld()); `path`: always (a glider's start, whose straight flight in crosses the doors' depth) */
function clearDoors(x: number, z: number, doors: THREE.Box3[], path = false): number {
  const [l, r] = doors;
  const m = FALL_CLEAR.door;
  if (!path && z > Math.max(l.max.z, r.max.z) + m) return x;
  return Math.min(Math.max(x, l.max.x + m), r.min.x - m);
}

/** B: a glider's rest z moved forward, in front of any plinth on the empty one's shelf, to GLIDE_CLEAR from its base */
function clearPlinths(x: number, z: number, plinth: THREE.Vector3): number {
  const k = CAB_H / 2;
  const es = W.cab.slots.find((s) => s.id === 'empty');
  if (!es) return z;
  const c = GLIDE_CLEAR.plinth * k + GLIDE_CLEAR.gap;
  for (const s of W.cab.slots) {
    if (s.shelf !== es.shelf) continue;
    const dx = x - (plinth.x + (s.x - es.x) * k);
    if (Math.abs(dx) < c) z = Math.max(z, plinth.z + Math.sqrt(c * c - dx * dx));
  }
  return z;
}

/** B: letter i falling past the plinth (in front of the cabinet) or gliding onto its shelf */
function fallPose(t: number, i: number, lens: THREE.Vector3, P: boolean, doors: THREE.Box3[]) {
  const plinth = W.cab.emptyWorld();
  const shelfY = plinth.y - 0.066 * (CAB_H / 2) - 0.002;
  if (i < SHELF_N) {
    // gliders: in from the front and above, landing on the shelf around (never on) the plinth
    const side = i % 2 ? 1 : -1;
    const land = T.we2 + 0.4 + i * 0.42 + 0.2 * hash(i * 3.1);
    const restP = V(plinth.x + side * (0.1 + 0.07 * (i >> 1) + 0.02 * hash(i)), shelfY + 0.0015 * i, plinth.z + 0.06 + 0.06 * hash(i * 5.3));
    restP.z = clearPlinths(restP.x, restP.z, plinth);
    const u = clamp01((t - (land - 1.1)) / 1.1);
    if (t < land - 1.1) return { pos: restP, show: 0, scale: SWIRL_SCALE * 0.55 };
    const e = 1 - Math.pow(1 - u, 2.2);
    const from = restP.clone().add(V(side * 0.12, 0.35, 0.55));
    // (sweep 7: the leftmost gliders flew in from beyond the folded left door, through it; they start inside it)
    from.x = clearDoors(from.x, from.z, doors, true);
    const pos = from.lerp(restP, e);
    pos.y += Math.sin(u * Math.PI) * 0.04;
    return { pos, yaw: (hash(i * 7) - 0.5) * 0.9 + (1 - e) * 1.4 * side, tiltX: (1 - e) * 0.6 * Math.sin(u * 9), tiltZ: (1 - e) * 0.4, show: 1, scale: SWIRL_SCALE * 0.55 };
  }
  // fallers: flutter down in front of the glass, slowing as they settle out of frame
  const j = i - SHELF_N;
  const start = T.we2 - B_LEAD - 0.6 + 4.2 * hash(j * 2.3 + 1);
  const u = t - start;
  const [xc, z0] = clearFall(plinth.x + (hash(j * 4.1) - 0.5) * 0.75, plinth.z + 0.12 + 0.3 * hash(j * 6.9), j, lens, P);
  const x0 = clearDoors(xc, z0, doors);
  const y = plinth.y + 0.45 - u * (0.16 + 0.08 * hash(j));
  const fl = Math.sin(u * (2.2 + hash(j * 3) * 1.5) + j);
  return {
    pos: V(x0 + 0.06 * fl, y, z0 + 0.03 * Math.cos(u * 1.7 + j)),
    yaw: hash(j * 9) * 6.28 + u * 0.4,
    tiltX: 0.5 * fl + 0.3,
    tiltZ: 0.4 * Math.cos(u * 2.3 + j),
    flip: 0.5 + 0.5 * fl,
    scale: SWIRL_SCALE * 0.55,
    show: u > 0 && y > plinth.y - 0.5 ? 1 : 0,
  };
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    // the swell: the company in the footlights, the letters lifting off the desk; by the first words the
    // camera has craned up and right onto the hero: the swirl round the open door, lit by the cabinet
    // (the theatre drops out of frame left, the dame's shadow stays soft at the edge); then a slow push
    const k = craneK(frameT);
    // 9:16: the stage opening fills the frame's width, the company at a readable size (review r2: it was tiny under
    // its header); 16:9 as before
    const fs = P ? W.theatre.frontShot({ portrait: true, fill: STAGE_FILL_P, aim: STAGE_AIM_P, lift: STAGE_LIFT_P }) : null;
    const stage = fs ? fs.target.clone() : W.theatre.stageWorld(V(0, 0.06, 0));
    const p0 = (fs ? fs.pos.clone() : V(-0.06, 0.1, 0.78)).lerp(stage, STAGE_PUSH * easeInOutCubic(seg(t, T.t0, T.we - SWIRL_CUT)));
    const p1 = P ? SWIRL_CAM.p : SWIRL_CAM.l;
    const push = smooth(seg(t, T.we + 0.6, T.we2 - B_LEAD)) * SWIRL_PUSH;
    const pos = p0.lerp(p1, k).add(V(0, 0.02, -1).multiplyScalar(push));
    const door = V(OFFICE.door.x, P ? 0.66 : 0.6, AXIS.z - 0.1);
    const tgt = stage.clone().lerp(door, smooth(seg(k, 0.1, 0.9)));
    const focus = lerp(pos.distanceTo(stage), pos.distanceTo(door), k);
    return { pos, tgt, fov: lerp(fs ? fs.fov : 34, P ? 46 : 30, k), focus, ap: lerp(0.006, SWIRL_AP, k) };
  }
  // B: in front of the open cabinet at the empty plinth, a slow push
  const plinth = W.cab.emptyWorld();
  const u = easeInOutCubic(seg(t, T.we2 - B_LEAD, T.t1));
  // aimed at the empty air above the plinth, where something would stand; looking a little down on it
  // (portrait: the plinth low in frame, the favourites on the shelf above it in the top)
  const bc = P ? B_CAM_P : B_CAM;
  const tgt = plinth.clone().add(V(0, bc.aimH, 0));
  const pos = tgt.clone().add(bc.off).add(B_PUSH.clone().multiplyScalar(u));
  return { pos, tgt, fov: bc.fov, focus: pos.distanceTo(plinth), ap: 0.006 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = finalTimes(ctx);
    DAME_TALK = merge([lineTalk(ctx, 'final', FINAL_LINE, 0), lineTalk(ctx, 'final', FINAL_LINE, 1)]);
    const cin = ctx.cin;
    await letterReady();
    const office = await HcOffice.create(cin, { dust: 700 });
    ctx.group.add(office.group);
    // the lamp stops at the back wall: only what passes the doorway reaches the machine's room
    ctx.group.add(wallCaster());
    const theatre = await Theatre.create({ env: cin.envMap });
    theatre.root.position.copy(OFFICE.theatre.pos);
    theatre.root.scale.setScalar(OFFICE.theatre.scale);
    // a night sky behind the company: the finale's backdrop
    theatre.paint(0, (c, w, h) => {
      PAINT.ground(c, w, h, 5);
      PAINT.sky(c, w, h, h * 0.86, '#0f1a3a', '#3a4d7a');
      for (let i = 0; i < 70; i++) {
        const x = hash(i * 3.3) * w;
        const y = hash(i * 7.1) * h * 0.8;
        const r = 3 + 9 * hash(i * 1.7) * hash(i * 2.9);
        c.fillStyle = '#EFE6D2';
        c.beginPath();
        c.moveTo(x, y - r * 2);
        c.lineTo(x + r * 0.35, y);
        c.lineTo(x, y + r * 2);
        c.lineTo(x - r * 0.35, y);
        c.fill();
      }
      PAINT.vignette(c, w, h, 0.6);
    });
    ctx.group.add(theatre.root);
    const company = COMPANY.map((p, i) => {
      const s = new Silhouette({ kind: p.kind, figure: 'full', mode: 'standee', height: p.h, hat: p.hat, facing: p.facing, env: cin.envMap, seed: 70 + i });
      s.root.position.set(p.x, 0, 0.02 - 0.02 * (i % 2));
      theatre.stage.add(s.root);
      return s;
    });
    const cab = new Cabinet({ env: cin.envMap, height: CAB_H });
    await cab.ready;
    cab.group.position.copy(CAB_AT);
    office.behind.add(cab.group);
    const swirl = new LetterPile(cin, { count: SWIRL_N, kind: 'envelope', copes: HOPES, seed: 7 });
    ctx.group.add(swirl.mesh);
    const fall = new LetterPile(cin, { count: FALL_N, kind: 'envelope', copes: HOPES, seed: 9 });
    office.behind.add(fall.mesh);
    const tally = new Tally(cin);
    ctx.group.add(tally.group);
    const rest = Array.from({ length: SWIRL_N }, (_, i) => restOf(i));
    W = { office, theatre, company, cab, swirl, fall, tally, rest };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const bT = buttonAt();
    const sink = smooth(seg(t, bT + 0.35, bT + 0.35 + SINK));
    const button = hit(t, bT, 0.16);
    // ---- the office: lamp on, the door wide open on the machine's room; her shadow in full cry
    W.office.set(
      {
        t,
        lamp: 0,
        door: 1,
        doorOpen: 1,
        doorIn: DOOR_IN,
        behindGlow: 0.2,
        limelight: s === 'A' ? lerp(1, SECONDARY, craneK(sub.frameT)) : 0,
        // she sings with the company ("in full cry"): the jaw, the head into the words, the arm's lift (dame-act.ts)
        dame: { x: DAME_X, pose: dameAct(t, { talk: DAME_TALK, base: () => DAME_POSES.mc }), time: t },
        jolt: 0.4 * button,
        show: { tray: false, tube: false, pigeonholes: false, lamp: false },
      },
      sub,
    );
    // ---- the theatre: curtain up, footlights blazing, the company singing (a gentle sway on the beat)
    W.theatre.update({ t, face: THEATRE_FACE, curtain: 1, drops: [1, 0, 0], footlights: FOOT * lerp(1, SECONDARY, s === 'A' ? craneK(sub.frameT) : 1) * (1 - 0.8 * sink), glow: 0.15, stageKey: STAGE_KEY });
    // (the polish pass: no metronome sway; the cast draws breath together before the first "We", a beat apart)
    W.company.forEach((c, i) => {
      c.update({ t });
      const a = T.we - BREATH.lead + i * BREATH.step;
      c.paper.rotation.z += BREATH.amp * Math.sin(Math.PI * minJerk(seg(t, a, a + BREATH.dur))) * (c.paper.scale.x < 0 ? -1 : 1);
    });
    // ---- the cabinet: lit, doors open, the empty plinth's pale spot; the button flashes it
    W.cab.update({ t, glow: 1 - 0.7 * sink, lit: 1, open: 1, empty: (s === 'B' ? smooth(seg(t, T.we2 - B_LEAD, T.we2 + 0.6)) : 0.3) * EMPTY_SPOT, beam: s === 'B' ? smooth(seg(t, T.we2 - B_LEAD, T.we2 + BEAM_RISE)) * (1 - BEAM_SINK * sink) : 0, flash: button, frost: 0.4 });
    // ---- the letters
    for (let i = 0; i < SWIRL_N; i++) W.swirl.pose(i, s === 'A' ? swirlPose(t, i) : { pos: V(0, -5, 0), show: 0 });
    W.swirl.commit();
    // (the fallers keep clear of B's camera where it ends, nearest them)
    const lens = s === 'B' ? camFor(ctx, 'B', T.t1).pos : null;
    const doors = lens ? W.cab.doorsWorld() : [];
    for (let i = 0; i < FALL_N; i++) W.fall.pose(i, lens ? fallPose(t, i, lens, ctx.cin.portrait, doors) : { pos: V(0, -5, 0), show: 0 });
    W.fall.commit();
    // ---- the tally: every hope in, none granted
    W.tally.set({ pos: OFFICE.slots.tally, received: FINAL.tally.received, plus: FINAL.tally.plus, granted: 0, show: s === 'A' ? 1 : 0, glow: 0.6 });
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    const sh = kickDip(kickAt(t, bT), BUTTON_DIP);
    cin.shot(cam.pos.clone().add(sh), cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hccam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), { fov: v[6] ?? 40, aperture: 0 });
    }
    // ---- grade: the finale's glow; the button's flash; sinking toward the coda's dark
    gradeOffice(cin, GRADE);
    cin.grade.flash = 0.18 * button;
    cin.grade.flashColor = [0.55, 0.7, 1.0];
    // the footlit stage close-up sits lower; the exposure opens as the crane reaches the blue doorway
    const open = s === 'A' ? craneK(sub.frameT) : 1;
    cin.grade.exposure = GRADE.exposure * lerp(STAGE_EXPOSURE, 1, open) * (1 - 0.45 * sink);
  },

  shutter: (ctx, t) => (shotAt(t) === 'A' ? 0.45 : 0.5),

  hud(ctx) {
    drawSlate(ctx.cin, 0.75);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    if (shotAt(t) === 'A') return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.6 };
    // B: above the plinth (its label stays clear below)
    return { ...VOICES, place: P ? 0.16 : 'high', pulse: 0.4 };
  },
};
export default section;
