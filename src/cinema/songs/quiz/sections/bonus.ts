import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { minJerk } from '../../../kit/motion.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';
import { TOTE_TOP } from '../../../heroes/qz-board.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { preloadCards } from '../../../heroes/qz-puppets-parts.ts';
import { Podium, Lectern, verdict, applyVerdictGrade, drawVerdict, buzzLamp } from '../../../heroes/qz-podium.ts';
import { FloorRow } from '../../../heroes/qz-plaques.ts';
import { QZ } from '../palette.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { BONUS } from '../copy.ts';
import { bonusTimes, type BonusTimes } from './bonus-time.ts';
import { kitReady } from './bonus-kit.ts';
import { growTree, growCurve, TREE, type TreeHero } from './bonus-tree.ts';
import { Molecules, ringSlots, splitPose, ATOM, type MolPlan } from './bonus-co2.ts';
import { BigScale, needleAt } from './bonus-scale.ts';
import { Sirens } from './bonus-lights.ts';
import { showTag, type ShowTag } from './bonus-tags.ts';
import { HazeCone } from './br1-world.ts';
import { Dust } from '../../../dust.ts';

/**
 * BONUS ROUND · 106.2–121.6 · builder D. Storyboard: docs/storyboard-09.md
 * (BONUS). Book: Ch. 6, "Some lower bounds on what a superintelligence could
 * do are given by Nature": where does a tree's wood come from? Not the soil
 * (mostly rock and minerals), not the sunlight (light isn't matter): trees
 * are made mostly out of air, stripping carbon from CO₂ with sunlight. (About
 * half a tree is water; most of the rest is carbon from the air.)
 *
 * Shots (frame time; every hit keyed to a sung word, bonus-time.ts):
 *   B1 → "A" −0.12       the set in bonus mode: amber sirens sweep, bulbs chase; BONUS ROUND lands
 *                        on the tote board on "round"; the hostess holds up her BONUS card  "Bonus round!"
 *   B2 → "so" −0.05      the acorn on the plinth (A SEED tag); the bell jar flies; it splits on
 *                        "grows" and an oak grows up through the set in time-lapse    "A tree grows from a seed,"
 *   B3 → "The"¹ −0.1     the full tree in the flies; the big scale's needle slams to TONS on "tons";
 *                        the tote board's three answer rows riffle face down   "so where'd the tons of wood come from?"
 *   B4 → buzz² +0.12     the skeptic at his podium: "The soil!" BUZZ ✕, "The sunlight!" BUZZ ✕ (B's
 *                        verdict flash; the rows land and their lamps bang on)     "The soil! The sunlight!"
 *   B5 → "air"² −0.15    the hostess at her lectern, the board behind her: THE AIR! lands on "air", ✓ and the
 *                        DING; the wrong rows riffle to their reasons (SOIL: MOSTLY ROCK, LIGHT ISN'T STUFF)
 *                                                                "It's the air! It spins"
 *   B6 → "a"² +0.1       in the canopy, the back door open to the sun: CO₂ kit models drift in the
 *                        sunbeam into the leaves (CO₂ FROM THE AIR on "air"); one comes apart on "wood": the
 *                        oxygens pair off and float away (THE OXYGEN GOES), the carbon dives into the twig
 *                        (THE CARBON STAYS)                         "the air to wood,"
 *   B7 → "on" +0.35      down to the trunk's museum cutaway: carbons stream down and pack into the growth
 *                        rings, ring by ring; the brass plate: A TREE IS ABOUT HALF WATER…  "a factory run"
 *   B8 → end             THE FLOOR on the apron, the tree towering in the sun behind: plaque 4 (EVERY TREE)
 *                        slams in on "sun!" (builder E's row)                 "on sun!"
 * Words: copy.ts BONUS. Edit map: ../EDIT.md (D · BONUS + BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** the time-lapse: the acorn splits over "grows"; the tree grows from "grows" to GROW_END s before "tons" */
/** B7's brass note (BONUS.note) beside the slice: its card size (m), its offset in the camera's right/up frame (beside():
 *  9:16 halves dx and grows dy) and scale. 9:16 has a narrower, taller card (three shorter rows) set nearer the trunk: the
 *  16:9 card ran off the tall frame's right edge ("MOS", "FROM THE A"; sweep 10 r3 critic item 3). */
/** B7's note is up and still at the cut (sweep 10 r8, critic row 12): its pop starts `lead` s before B7's cut (T.a2 + 0.1),
 *  while the card is hidden, so its spring has settled by the cut. It popped on "factory", 0.1 s into the 1.5 s shot, and
 *  its fourteen words were still blurred 0.2 s in. `&qznote=0` on the studio URL shows the old pop. */
const NOTE_SETTLED = { lead: 0.45, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qznote') !== '0' };
const NOTE_TAG = {
  l: { w: 0.9, h: 0.2, dx: 0.44, dy: 0.2, scale: 0.78, lines: 2 },
  p: { w: 0.5, h: 0.26, dx: 0.0, dy: 0.24, scale: 0.9, lines: 3 },
};
/** B6's molecule tags beside the hero leaf: offsets in beside()'s camera frame, the pull toward the lens (m) and the scale. 9:16 sets
 *  THE CARBON STAYS a little in from the left edge (it touched it) and THE OXYGEN GOES up and left of the molecule, a
 *  little nearer the lens: on the right a leaf covered its X and a near branch crossed it (sweep 10 r3 critic item 3). */
const B6_TAGS = {
  l: { co2: [-0.34, 0.18, 0.15, 1], oxygen: [0.3, 0.2, 0.15, 1], carbon: [-0.32, -0.16, 0.15, 1] },
  p: { co2: [-0.34, 0.18, 0.15, 1], oxygen: [-0.23, 0.21, 0.28, 0.84], carbon: [-0.22, -0.16, 0.15, 1] },
} as const;

/** B6-B7 ("It spins the air to wood, a factory run on sun!"): a soft warm shade behind the read-along's band, centre y,
 *  half-width and half-height (fractions of the frame) and its darkness at the centre. The line sat on the white floor
 *  and backdrop glare and its unsung words nearly vanished, most in 9:16 (sweep 10 r3 critic item 5). a 0 for none. */
const LYRIC_POOL = { l: { y: 0.84, rx: 0.34, ry: 0.075, a: 0.42 }, p: { y: 0.835, rx: 0.56, ry: 0.07, a: 0.55 } };

/** the follow spot on the hostess in the shots where she sings at her lectern (B1 "Bonus round!", B5 "It's the air!", B8
 *  the tree's wide): her soft warm key, as in her other shots (v1, ch1 C8: level 0.9, the pool's radius 0.6 at her chest).
 *  Without it she had no key and read as a dark bronze doll (sweep 10 r3 critic item 2). level 0 for none. */
const HOSTESS_KEY = { shots: ['B1', 'B5', 'B8'] as string[], level: 0.9, aimY: 1.46, radius: 0.6 };

const GROW_END = 0.25;
/** B2: the macro on the acorn pushes this much of the way in; the cut to the plinth comes this long before "grows" (s);
 *  from there the camera rises this far (m) with the crown by "so" */
const B2_MACRO_PUSH = 0.12;
const B2_CUT = 0.05;
const B2_RISE = 0.9;
/** (r3, mv-cam-d) B2's tilt up after the growing crown: one eased tilt from the cut on "grows" that lands at rest on
 *  the cut to B3, its aim rising to `end` of the crown's full growth (the crown is at ~0.77 then and still climbing:
 *  its lower boughs stay in the frame's top, into B3's shot of the oak in the flies). It followed the crown itself (growAt), which
 *  surges until 0.25 s before "tons", so the tilt was at its fastest on the cut: 25 / 27 px a frame (16:9 / 9:16) */
const B2_AIM = { end: 0.62 };
/** B5: the hostess at her lectern, the board above her (camera a → b, aim, lens) */
const B5_CAM = {
  l: { a: new THREE.Vector3(-2.1, 1.65, 4.75), b: new THREE.Vector3(-2.3, 1.65, 4.45), tgt: new THREE.Vector3(-3.6, 2.1, -1.9), fov: 38 },
  // (9:16 from the house right and above her eye line: the board above her beehive, she big enough to read; from her
  // right-front at 5 m she was a small figure under the board, round 1)
  p: { a: new THREE.Vector3(-1.8, 2.33, 3.45), b: new THREE.Vector3(-1.95, 2.35, 3.25), tgt: new THREE.Vector3(-4.6, 1.85, -1.2), fov: 58 },
};
/** B5: where the ✓ (the DING on "air") sits in the frame (fractions of width, height) */
const B5_TICK = { l: [0.64, 0.44] as [number, number], p: [0.74, 0.58] as [number, number] };
/** B3: the cut from the oak to the scale comes this long before "tons" (s) */
const B3_CUT = 0.12;
/** the trunks keep thickening a little after the front reaches the twigs (s past "tons") */
const THICK_TAIL = 0.6;
/** the bell jar flies out this long before "tree" */
const DOME_LEAD = 0.5;
/** 9:16: where the skeptic's "The soil!" / "The sunlight!" sit (above his head, clear of the nameplate) */
const SKEPTIC_LYRIC_P = 0.12;
/** 16:9 B8 (THE FLOOR, the oak behind): the read-along in two rows on the right, over the dark deck under the skeptic's
 *  podium (sweep 7: at 'low' "It spins the air to wood, a factory run on sun!" crossed the soft THE FLOOR: ALREADY DONE
 *  sign's lit letters, 120.2-121.0). Changes on the cut into B8 */
const B8_LYRIC_L = { place: 0.93, x: 0.78, width: 0.38 };
const B8_LYRIC_P = 0.93;
/** B5 in 9:16 ("It's the air!", then "It spins the air to wood, a factory run on sun!"): centred at 0.86 the lines were
 *  printed across the question card in her hand as she tosses it (sweep 10 r8, critic row 10). They sit right of the
 *  card on the dark floor now, clear of the card and the lectern. `&qzair=0` on the studio URL shows the old place. */
const B5_LYRIC_P = { place: 0.845, x: 0.745, width: 0.42 };
/** 16:9 B4 -> B5: the cut to her falls after "It's" (T.its) is sung, so the kit can't hold "It's the air!" to it: it rose in
 *  under the skeptic's fading "The sunlight!" at B4's place and jumped right on the cut (114.1-114.6; critic row 6). From
 *  AIR_SWAP s before "It's" B4 wears B5's look: "The sunlight!" (sung to 114.4) leaves, and "It's the air!" arrives whole,
 *  where it stays through the cut. (Any earlier and "The sunlight!" fades before its word ends: the look's change is its exit.) `&qzair16=0` on the studio URL shows the old hand-over. */
const AIR_SWAP = 0.04;
/** 9:16 B3 (the oak in the flies, "A tree grows from a seed, so where'd the tons of wood come from?"): a row higher, on
 *  the dark pot and the curtain's foot; at 0.86 it lay across the footlights and THE FLOOR's bulb letters, 110.8-111.2
 *  (sweep 10 r8, critic row 14). `&qztreeline=0` on the studio URL shows the old place. */
const B3_LYRIC_P = { place: 0.8, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qztreeline') !== '0' };
const AIR16_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzair16') !== '0';
const SIREN_HUSH_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzsiren') !== '0';
const AIR_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzair') !== '0';
const B1_LYRIC = { l: { place: 0.82, x: 0.17, width: 0.26 }, p: { place: 0.95 } };
/** the sirens: standing on the tote board's cabinet top between its DING lamps (x ±1.55) and the bell, clear of the
 *  striker (x -0.4): board-local x from its centre, on the top's mid-depth (TOTE_TOP); on from the start, out by "tree".
 *  Sweep 7: they stood at x ±1.75 on the flaps' plane, inside the DING lamps, 23 cm past the cabinet's front face and
 *  8 cm above its top */
const SIREN_X = [-0.9, 0.9];
/** the sirens' size: 0.8 sets the chrome base (38 cm across at 1) on the 34 cm-deep cabinet top */
const SIREN_SCALE = 0.8;
const sirenAt = () => {
  const B = STUDIO.slots.board;
  const c = Math.cos(B.yaw), s = Math.sin(B.yaw), z = TOTE_TOP.z;
  return SIREN_X.map((x) => new THREE.Vector3(B.pos.x + x * c + z * s, B.pos.y + TOTE_TOP.y, B.pos.z - x * s + z * c));
};
/** the scale: where it stands (deck) and its heading */
const SCALE_AT = new THREE.Vector3(-1.3, 0, 1.65);
const SCALE_YAW = 0.5;
/** the sun through the back door (stage-local): lamp, aim, colour, power; the door rolls up from DOOR_LEAD before "spins" */
/** B8 (THE FLOOR, the oak behind, 119.8-121.6): the daylight beyond the open back door at a toned, warm value (`level` x
 *  QZ.daylight, mixed `warm` toward `tint`) instead of 2.2x, so the door is no longer the brightest thing in the wide and
 *  sits in the set; the studio haze (`haze` x) the sun shaft (`shaft` x) that veil it and the sun lamp's power through it (`sun` x) are cut with it; every other shot keeps the 2.2x sky (sweep 10 r8, critic AAA 2). `&qzdoor=0` on the studio URL shows
 *  the landed picture. */
const B8_SKY = { level: 0.45, tint: '#D9A866', warm: 0.5, haze: 0.4, shaft: 0.5, sun: 0.45, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzdoor') !== '0' };
const SKY_LEVEL = 2.2;
const SUN = { pos: new THREE.Vector3(1.6, 2.7, -13), aim: new THREE.Vector3(0, 3.7, 0.9), color: '#FFF1D2', power: 4.2, angle: 0.3, haze: 0.06 };
const DOOR_LEAD = 1.3;
/** the trunk's cutaway: a slice (centre height above the turntable, height) slides OUT m toward the audience,
 *  over CUT_SLIDE s from "wood"² + CUT_LAG */
const CUT = { y: 1.3, h: 0.26, out: 0.8 };
const CUT_LAG = 0.15;
const CUT_SLIDE = 0.7;
/**
 * B8_CUT (sweep 10 round 10): the cut to B8 (THE FLOOR, the oak behind), where plaque 4 (EVERY TREE) falls into its
 * slot and slams on "sun!" (heroes/qz-plaques.ts PLAQUE_CUES, after 0.30 s of fall). It was "on" + `afterOn` (119.77),
 * 0.23 s before "sun!" (120.00), so the wide opened on the empty slot and the fall was seen. The word-timing
 * correction put "sun!" at 119.81, on the wide's second frame: the plaque was a blur already at its slot. Now the cut
 * is the earlier of "on" + `afterOn` and "sun!" - `beforeSun` (119.58), so the wide opens `beforeSun` before the slam,
 * as it did. B7's move ends and the slice starts back in on this cut too. `&qzb8cut=0` shows main's "on" + 0.35.
 */
const B8_CUT = { afterOn: 0.35, beforeSun: 0.23, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzb8cut') !== '0' };
/** when B8 opens (B8_CUT) */
const b8At = () => (B8_CUT.on ? Math.min(T.on + B8_CUT.afterOn, T.sun - B8_CUT.beforeSun) : T.on + B8_CUT.afterOn);
/** the carbon rings on the slice's top: first ring radius (m from the pith), spacing, how many */
const RINGS = { r0: 0.09, dr: 0.1, n: 3 };
/** the hero carbon sits in its leaf HERO_HOLD s after the split, then takes HERO_DOWN s down to the slice */
const HERO_HOLD = 0.45;
const HERO_DOWN = 1.3;
/** B6: other molecules closer than this to the camera fade out (m), so the hero reads alone */
const CANOPY_CLEAR = 1.6;
/** B6/B7: the grade's saturation (the canopy's greens and the red oxygens calmer) */
const CANOPY_SAT = 0.82;
/** how many CO₂ models (the hero is molecule 0); one carbon each */
const MOL_N = 22;

// ---------------------------------------------------------------- state
type Shot = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7' | 'B8';
let T: BonusTimes;
interface World {
  S: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  tree: TreeHero;
  scale: BigScale;
  sirens: Sirens;
  co2: Molecules;
  row: FloorRow;
  sun: HazeCone;
  motes: Dust;
  halo: THREE.Sprite;
  sky: THREE.Mesh;
  tags: Record<'seed' | 'co2' | 'carbon' | 'oxygen' | 'note', ShowTag>;
  /** the hero molecule's leaf (world) */
  heroLeaf: THREE.Vector3;
  top: THREE.Vector3;
}
let W: World;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const HOSTESS_AT = () => {
  const L = STUDIO.slots.lectern;
  const y = STUDIO.slots.lecternYaw;
  return V(L.x - 0.42 * Math.sin(y), 0, L.z - 0.42 * Math.cos(y));
};
const SKEPTIC_AT = () => {
  const P = STUDIO.slots.podium;
  const y = STUDIO.slots.podiumYaw;
  return V(P.x - 0.42 * Math.sin(y), 0, P.z - 0.42 * Math.cos(y));
};

const shotAt = (t: number): Shot =>
  t < T.a - 0.12 ? 'B1' : t < T.so - 0.05 ? 'B2' : t < T.the1 - 0.1 ? 'B3' : t < T.buzz2 + 0.12 ? 'B4' : t < T.air2 + 0.05 ? 'B5' : t < T.a2 + 0.1 ? 'B6' : t < b8At() ? 'B7' : 'B8';

const growAt = (t: number) => growCurve(seg(t, T.grows - 0.05, T.tons - GROW_END));
const slideAt = (t: number) => smooth(seg(t, T.wood2 + CUT_LAG, T.wood2 + CUT_LAG + CUT_SLIDE)) * (1 - smooth(seg(t, b8At(), b8At() + 0.55)));
/** the slice's top-face centre (world) when fully out */
const sliceTop = () => {
  const sc = W.tree.stemAt(CUT.y);
  return W.top.clone().add(V(sc.x, CUT.y + CUT.h / 2, sc.y + CUT.out));
};
const thickAt = (t: number) => Math.max(growAt(t), smooth(seg(t, T.grows, T.tons + THICK_TAIL)));

// ---------------------------------------------------------------- the molecules' plan
function planMolecules(): MolPlan[] {
  const tree = W.tree;
  const top = W.top;
  const toWorld = (p: THREE.Vector3) => p.clone().add(top);
  const st = sliceTop();
  // the rings sit inside the slice's real radius (pith to just inside the bark)
  const sr = tree.trunkR(CUT.y);
  const r0 = Math.min(RINGS.r0, sr * 0.3);
  const dr = Math.min(RINGS.dr, (sr * 0.82 - r0) / Math.max(1, RINGS.n - 1));
  const slots = ringSlots(st.clone().setY(0), st.y, r0, dr, RINGS.n, Math.PI * 2, ATOM.C * 0.95);
  const flat = slots.flat();
  // tips facing the camera side (+z), mid-height, sorted by how close they are to the hero spot
  const front = tree.tips
    .map((k, idx) => ({ k: idx, p: toWorld(new THREE.Vector3().fromArray(tree.tree.pos, k * 3)) }))
    .filter((o) => o.p.z > top.z + 0.5 && o.p.y > top.y + 2.2 && o.p.y < top.y + 5.0);
  const heroSpot = top.clone().add(V(0.55, 2.55, 1.35));
  front.sort((a, b) => a.p.distanceTo(heroSpot) - b.p.distanceTo(heroSpot));
  const plans: MolPlan[] = [];
  for (let m = 0; m < MOL_N; m++) {
    const pick = front[Math.min(front.length - 1, m === 0 ? 0 : 1 + Math.floor((m * 7.31) % Math.max(1, front.length - 1)))];
    const leaf = pick.p.clone();
    const seedH = (j: number) => Math.abs(Math.sin(m * 12.9898 + j * 78.233) * 43758.5453) % 1;
    // they drift in from the sunward side, out of the beam
    const from = leaf.clone().add(V(-0.4 + seedH(1) * 1.2, -0.5 + seedH(2) * 0.9, -1.2 - seedH(3) * 1.4));
    // the hero splits on "wood"; the rest before and after, so the rings keep filling through "factory run on"
    const tSplit = m === 0 ? T.wood2 : T.air2 - 0.2 + seedH(4) * (T.on - T.air2) * 0.9;
    const t0 = m === 0 ? T.air2 - 1.2 : tSplit - 1.4 - seedH(5) * 0.8;
    const local = tree.leafPath(pick.k, CUT.y + CUT.h);
    const path = [leaf, ...local.map(toWorld)];
    // the last leg: down the trunk to the gap, out over the slice (its slot is given below, by arrival)
    const slot = flat[0];
    path.push(top.clone().add(V(0, CUT.y + CUT.h * 0.7, 0)));
    path.push(st.clone().add(V(0, 0.18, 0)));
    // the O₂ floats up and away upstage (never into the lens)
    const away = V(0.35 + seedH(6) * 0.3, 0.85, -0.25 - seedH(7) * 0.3).normalize();
    plans.push({ from, leaf, tSplit, t0, path, down: 0.75 + seedH(8) * 0.4, slot, away, seed: m * 1.7 + 0.3 });
  }
  // the carbons fill the rings from the pith outward, in the order they arrive (no one lands before the slice is out)
  const minLand = T.wood2 + CUT_LAG + CUT_SLIDE * 0.8;
  for (const p of plans) p.down = Math.max(p.down, minLand - p.tSplit - 0.2);
  // the hero lingers in its leaf (THE CARBON STAYS), then runs down the branches and lands in the slice during B7
  plans[0].hold = HERO_HOLD;
  plans[0].down = HERO_DOWN;
  const order = plans.map((p, i) => ({ i, land: p.tSplit + 0.2 + (p.hold ?? 0) + p.down })).sort((a, b) => a.land - b.land);
  order.forEach((o, k) => (plans[o.i].slot = flat[k % flat.length]));
  return plans;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  const top = W.top;
  if (s === 'B1') {
    // the hostess at her lectern with her BONUS card big in the lower left, the tote board and its sirens filling the right
    const u = easeInOutCubic(seg(t, T.t0, T.a - 0.12));
    const pos = (P ? V(-1.9, 1.75, 5.2) : V(-1.55, 1.7, 4.3)).lerp(P ? V(-2.3, 1.75, 4.4) : V(-2.05, 1.72, 3.55), u);
    const tgt = (P ? V(-4.4, 2.35, -0.6) : V(-4.9, 2.25, -0.9)).lerp(P ? V(-4.3, 2.3, -0.5) : V(-4.8, 2.2, -0.8), u);
    return { pos, tgt, fov: P ? 52 : 38, ap: 0.01, focus: pos.distanceTo(HOSTESS_AT().setY(1.5)) };
  }
  if (s === 'B2') {
    // macro on the acorn (a slow push); on "grows" a cut to the plinth as it splits, the camera rising gently with the
    // growing crown (polish pass: a 0.9 s pull back then a 1 s crane-out to the wide, 60-76 px/frame, read as whips)
    const g = growAt(t);
    if (ft < T.grows - B2_CUT) {
      const u = smooth(seg(t, T.a - 0.12, T.grows - B2_CUT));
      const a = top.clone().add(P ? V(0.18, 0.16, 0.62) : V(0.22, 0.12, 0.55));
      const pos = a.lerp(top.clone().add(V(0.03, 0.03, 0)), B2_MACRO_PUSH * u);
      return { pos, tgt: top.clone().add(V(0.03, 0.03, 0)), fov: P ? 46 : 34, ap: 0.0025, focus: pos.distanceTo(top) };
    }
    const r = minJerk(seg(t, T.grows - B2_CUT, T.so));
    const gAim = B2_AIM.end * minJerk(seg(t, T.grows - B2_CUT, T.so - 0.05));
    const b = { pos: top.clone().add(P ? V(0.4, 0.7, 2.2) : V(0.55, 0.55, 1.7)).add(V(0, B2_RISE * r, 0.5 * r)), tgt: top.clone().add(V(0.05, 0.12 + 1.7 * gAim, 0)) };
    return { pos: b.pos, tgt: b.tgt, fov: P ? 52 : 40, ap: 0.008, focus: b.pos.distanceTo(top.clone().add(V(0, 0.4 + 0.8 * g, 0))) };
  }
  if (s === 'B3') {
    // the oak in the flies from the house (held, a slow drift up); on "tons" a cut to the big scale, its needle slamming
    // round to TONS (polish pass: a 0.47 s push from the house onto the dial, 125 px/frame, read as a whip)
    const dial = W.scale.dialCentre();
    if (ft < T.tons - B3_CUT) {
      const u = smooth(seg(t, T.so - 0.05, T.tons - B3_CUT));
      const pos = (P ? V(2.4, 1.0, 10.2) : V(2.9, 1.15, 7.9)).add(V(0, 0.25 * u, 0));
      const tgt = (P ? V(0.4, 3.6, 0.6) : V(-0.3, 3.3, 0.5)).add(V(0, 0.2 * u, 0));
      return { pos, tgt, fov: P ? 60 : 46, ap: 0.008, focus: pos.distanceTo(V(0, 2.5, 0.9)) };
    }
    const u = smooth(seg(t, T.tons - B3_CUT, T.the1 - 0.1));
    const facing = new THREE.Vector3(Math.sin(SCALE_YAW), 0, Math.cos(SCALE_YAW));
    const side = new THREE.Vector3(facing.z, 0, -facing.x);
    const pos = dial.clone().addScaledVector(facing, (P ? 2.3 : 1.95) + 0.12 * (1 - u)).addScaledVector(side, P ? 0.0 : -0.45).add(V(0, 0.1, 0));
    const tgt = dial.clone().addScaledVector(side, P ? 0 : -0.42).add(V(0, P ? -0.35 : -0.2, 0));
    return { pos, tgt, fov: P ? 52 : 40, ap: 0.012, focus: pos.distanceTo(dial) };
  }
  if (s === 'B4') {
    const sk = SKEPTIC_AT();
    const u = smooth(seg(t, T.the1 - 0.1, T.buzz2 + 0.12));
    const pos = (P ? V(2.4, 1.55, 4.4) : V(2.05, 1.52, 4.0)).lerp(P ? V(2.5, 1.55, 4.1) : V(2.15, 1.52, 3.75), u);
    const tgt = sk.clone().add(V(0.05, 1.35, 0));
    return { pos, tgt, fov: P ? 40 : 26, ap: 0.008, focus: pos.distanceTo(tgt) };
  }
  if (s === 'B5') {
    // the hostess at her lectern, the tote board behind her
    // (framed from her right-front so she stands left of centre, the board above her and the ✓ beside her: from the
    // house she was a small dim figure at the frame's foot under the ✓, polish pass)
    const u = smooth(seg(t, T.buzz2 + 0.12, T.air2 + 0.05));
    const c = P ? B5_CAM.p : B5_CAM.l;
    const pos = c.a.clone().lerp(c.b, u);
    const tgt = c.tgt.clone();
    return { pos, tgt, fov: c.fov, ap: 0.008, focus: pos.distanceTo(HOSTESS_AT().setY(1.5)) };
  }
  if (s === 'B6') {
    // under the front of the crown, looking upstage into the sun pouring through the open portal: the
    // leaves glow, the CO₂ models drift in the beam toward them; the hero meets its leaf, close
    const m = W.co2.plans[0];
    const leaf = m.leaf;
    const u = smooth(seg(t, T.air2 - 0.15, T.a2 + 0.1));
    const pos = leaf.clone().add(P ? V(-0.32, -0.3, 1.45) : V(-0.42, -0.24, 1.12)).add(V(0.1 * u, 0.05 * u, -0.18 * u));
    const tgt = leaf.clone().add(V(0.06, 0.06 - 0.22 * smooth(seg(t, T.wood2 + 0.1, T.a2 + 0.1)), -0.3));
    return { pos, tgt, fov: P ? 54 : 42, ap: 0.0065, focus: pos.distanceTo(leaf) - 0.1 };
  }
  if (s === 'B7') {
    // looking down onto the trunk's slice, out on its rails: the carbon packs into rings, pith outward
    // (one slow move over the whole shot: from "a" to "factory" it took 0.3 s, 132 px/frame, polish pass)
    const u = minJerk(seg(t, T.a2 + 0.1, b8At()));
    const st = sliceTop();
    const a = { pos: st.clone().add(P ? V(-0.3, 0.75, 1.7) : V(-0.38, 0.62, 1.38)), tgt: st.clone().add(V(0.06, 0.12, -0.2)) };
    const b = { pos: st.clone().add(P ? V(-0.12, 1.25, 1.05) : V(-0.2, 1.0, 0.78)), tgt: st.clone().add(V(0.14, -0.06, 0.02)) };
    const pos = a.pos.lerp(b.pos, u);
    const tgt = a.tgt.lerp(b.tgt, u);
    return { pos, tgt, fov: P ? 52 : 40, ap: 0.005, focus: pos.distanceTo(st) };
  }
  // B8: THE FLOOR in front (plaque 4's slot low in frame), the oak towering in the sun (between the TV cameras)
  const u = smooth(seg(t, b8At(), T.t1));
  const pos = (P ? V(2.4, 1.15, 6.6) : V(2.45, 1.25, 5.6)).lerp(P ? V(2.3, 1.2, 6.3) : V(2.3, 1.3, 5.3), u);
  const tgt = P ? V(1.42, 1.6, 2.0) : V(1.15, 0.95, 2.0);
  return { pos, tgt, fov: P ? 62 : 48, ap: 0.01, focus: pos.distanceTo(V(1.42, 0.4, STUDIO.slots.floor.pos.z)) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = bonusTimes(ctx);
    const cin = ctx.cin;
    await kitReady();
    // her BONUS card's face is drawn here, at load (the puppets preload only the numbered cards and 'BONUS\nROUND'): drawn
    // lazily it was missing on the first bonus frame a page drew (a blank white card in a straight run's first bonus frame,
    // and at any time a page reached the bonus without drawing an earlier bonus frame): a function of film time now
    await preloadCards([BONUS.card]);
    const S = await QzStudio.create(cin, { reflect: true, audience: true });
    ctx.group.add(S.group);
    // the tote board: BONUS ROUND, the rows face down (riffling) from "tons", the answers land on their words
    const A = BONUS.answers;
    S.board
      .land(0, T.round, BONUS.head)
      .riffle(1, T.tons)
      .riffle(2, T.tons + 0.06)
      .riffle(3, T.tons + 0.12)
      .land(1, T.soil, A[0].row)
      .lamp(1, T.buzz1, 'no')
      .land(1, T.buzz1 + 0.75, A[0].reason)
      .land(2, T.sunlight, A[1].row)
      .lamp(2, T.buzz2, 'no')
      .land(2, T.its + 0.25, A[1].reason)
      .land(3, T.air, A[2].row)
      .lamp(3, T.ding, 'yes')
      .compile();
    // the puppets, the podium, the lectern
    const hostess = new Puppet('hostess', { env: S.env });
    const skeptic = new Puppet('skeptic', { env: S.env });
    ctx.group.add(hostess.group, skeptic.group);
    await Promise.all([hostess.ready, skeptic.ready]);
    hostess.speak(ctx.clock.linesIn('bonus').filter((l) => l.voice === 'lead'));
    skeptic.speak(ctx.clock.linesIn('bonus').filter((l) => l.voice === 'duet'));
    const podium = await Podium.create(cin);
    podium.place({ pos: STUDIO.slots.podium, yaw: STUDIO.slots.podiumYaw });
    const lectern = await Lectern.create(cin);
    lectern.place({ pos: STUDIO.slots.lectern, yaw: STUDIO.slots.lecternYaw });
    ctx.group.add(podium.group, lectern.group);
    // the tree on the plinth's turntable
    const tree = await growTree(ctx);
    S.plinthTop.add(tree.group);
    // the big scale beside the plinth
    const scale = new BigScale(cin);
    scale.group.position.copy(SCALE_AT);
    scale.group.rotation.y = SCALE_YAW;
    ctx.group.add(scale.group);
    // the sirens on the proscenium
    const sirens = new Sirens(cin, sirenAt(), SIREN_SCALE);
    ctx.group.add(sirens.group);
    // the molecules
    const co2 = new Molecules(cin, { count: MOL_N });
    ctx.group.add(co2.group);
    // THE FLOOR (builder E)
    const row = await FloorRow.create(cin, ctx.clock, { env: S.env });
    row.place({ pos: STUDIO.slots.floor.pos, yaw: STUDIO.slots.floor.yaw });
    ctx.group.add(row.group);
    // the sunbeam through the open back door, and daylight beyond it
    const sun = new HazeCone();
    ctx.group.add(sun.mesh);
    // dust in the sunbeam round the canopy (it shows the air is there)
    const motes = new Dust(cin.lensUniforms, 1400, new THREE.Vector3(4, 3, 3), new THREE.Color(1.0, 0.93, 0.75));
    ctx.group.add(motes.points);
    // a soft cream halo that rides the hero carbon down the branches (so the eye can follow one atom)
    const hc = document.createElement('canvas');
    hc.width = hc.height = 128;
    const hx = hc.getContext('2d')!;
    const hg = hx.createRadialGradient(64, 64, 0, 64, 64, 64);
    hg.addColorStop(0, 'rgba(255,240,210,0.9)');
    hg.addColorStop(0.35, 'rgba(255,220,160,0.35)');
    hg.addColorStop(1, 'rgba(255,200,120,0)');
    hx.fillStyle = hg;
    hx.fillRect(0, 0, 128, 128);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    ctx.group.add(halo);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.daylight).multiplyScalar(SKY_LEVEL) }));
    sky.position.set(0, 8, -14);
    S.outside.add(sky);
    // the tags
    const tags = {
      seed: showTag(cin, { name: BONUS.seed.name, sub: BONUS.seed.sub, w: 0.12, h: 0.06, id: 'quiz/bonus/tag-seed' }),
      co2: showTag(cin, { name: BONUS.co2, sub: BONUS.co2Sub, w: 0.36, h: 0.14, id: 'quiz/bonus/tag-co2' }),
      carbon: showTag(cin, { name: BONUS.carbon, sub: BONUS.carbonSub, w: 0.36, h: 0.14, id: 'quiz/bonus/tag-carbon' }),
      oxygen: showTag(cin, { name: BONUS.oxygen, sub: BONUS.oxygenSub, w: 0.36, h: 0.14, id: 'quiz/bonus/tag-oxygen' }),
      note: showTag(cin, { name: BONUS.note, w: NOTE_TAG[cin.portrait ? 'p' : 'l'].w, h: NOTE_TAG[cin.portrait ? 'p' : 'l'].h, lines: NOTE_TAG[cin.portrait ? 'p' : 'l'].lines, tone: 'brass', id: 'quiz/bonus/tag-note' }),
    };
    for (const k of Object.keys(tags) as (keyof typeof tags)[]) ctx.group.add(tags[k].card.group);
    W = { S, hostess, skeptic, podium, lectern, tree, scale, sirens, co2, row, sun, motes, halo, sky, tags, heroLeaf: new THREE.Vector3(), top: new THREE.Vector3(0, STUDIO.plinthTopY, STUDIO.slots.plinth.z) };
    // pose the plinth once (risen) so the world positions below are right
    S.update(cin, { t: T.t0, plinth: { rise: 1, dome: 1 } });
    S.plinthTop.updateMatrixWorld(true);
    W.top.copy(S.anchor('plinthTop'));
    co2.plans = planMolecules();
    W.heroLeaf.copy(co2.plans[0].leaf);
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const top = W.top;
    // ---- the tree
    const g = growAt(t);
    const slide = slideAt(t);
    const sunOn0 = smooth(seg(t, T.spins - DOOR_LEAD, T.air2 - 0.2));
    W.tree.update({ t, grow: g, thick: thickAt(t), leaf: smooth(seg(g, 0.02, 0.25)), sway: 1, acorn: smooth(seg(t, T.grows - 0.1, T.grows + 0.35)), cut: { y: CUT.y, h: CUT.h, open: t > T.wood2 + CUT_LAG ? 1 : 0, slide, out: CUT.out }, sunDir: SUN.pos.clone().sub(SUN.aim), sunGlow: 1.6 * sunOn0 });
    // ---- the scale, the sirens, the molecules
    W.scale.set({ needle: needleAt(t, T.grows, T.tons) });
    const sirenOn = 1 - smooth(seg(t, T.tree - 0.4, T.tree + 0.3));
    W.sirens.update(t, sirenOn, cin.portrait && SIREN_HUSH_ON ? camFor(ctx, s, t, sub.frameT).pos : undefined);
    // the canopy shot keeps one clear hero: the other molecules stay out of the lens's near space
    // (the carbons on their rings ride the slice home as it slides back in: its offset from fully out, along +z)
    W.co2.update(t, s === 'B6' ? { cam: camFor(ctx, 'B6', t).pos, near: CANOPY_CLEAR, keep: 0 } : undefined, V(0, 0, (slide - 1) * CUT.out));
    W.co2.group.visible = s === 'B6' || s === 'B7' || s === 'B8';
    // ---- THE FLOOR row (plaque 4 lands on "sun!" by itself)
    const rowOut = W.row.update(t, { chase: 0.6 });
    // ---- the camera, the verdict kicks, then the studio
    const cam = camFor(ctx, s, t, sub.frameT);
    const vk = [verdict(t, T.buzz1, 'buzz'), verdict(t, T.buzz2, 'buzz'), verdict(t, T.ding, 'ding')];
    const v = vk.reduce((a, b) => ((b.kick?.lengthSq?.() ?? 0) > (a.kick?.lengthSq?.() ?? 0) ? b : a));
    const kick = slamDip(rowOut.kick).add(v.kick ?? V(0, 0, 0)); // (round 3: no shake(), cam-kick.ts)
    cin.shot(cam.pos.clone().add(kick), cam.tgt.clone().add(kick), { fov: cam.fov, aperture: cam.ap, focus: cam.focus, roll: v.roll ?? 0 });
    // the puppets look at this sub-frame's camera (posed after the shot: render-order independent)
    const hz = HOSTESS_AT();
    W.hostess.update(t, {
      pos: hz,
      yaw: STUDIO.slots.lecternYaw,
      frameT: sub.frameT,
      look: cin.camera.position, // (B5 too: she says it to us; looking up at the board she turned her face away)
      lookAmt: s === 'B5' ? 0.45 : 0.75,
      arms: (u: number) => armsAt(u, [
        [T.t0, 'cardUp'],
        [T.roundEnd + 0.2, 'mic'],
        [T.its, 'point'],
        [T.airEnd + 0.4, 'mic'],
      ]),
      card: 1,
      cardText: BONUS.card,
      smile: 0.7,
    });
    const sk = SKEPTIC_AT();
    W.skeptic.update(t, {
      pos: sk,
      yaw: STUDIO.slots.podiumYaw,
      frameT: sub.frameT,
      look: s === 'B4' ? cin.camera.position : V(0, 3, 0.9),
      arms: (u: number) => armsAt(u, [
        [T.t0, 'crossArms'],
        [T.the1, 'point'],
        [T.buzz1 + 0.12, 'podium'],
        [T.the2, 'protest'],
        [T.buzz2 + 0.4, 'crossArms', 0.55], // (the fold back eased over 0.55 s: review round 2)
      ]),
      lean: -0.08 * hit(t, T.buzz1, 0.25) - 0.08 * hit(t, T.buzz2, 0.25),
      brow: 0.6 * hit(t, T.buzz1, 0.4) + 0.6 * hit(t, T.buzz2, 0.4),
      eyesOpen: 0.85,
    });
    W.podium.update(t, { score: 0, answer: clamp01(seg(t, T.the1, T.the1 + 0.1)) * (t < T.its ? 1 : 0), buzz: Math.max(buzzLamp(t, T.buzz1), buzzLamp(t, T.buzz2)) });
    W.lectern.update(t, { taken: 0 });
    const sunOn = smooth(seg(t, T.spins - DOOR_LEAD, T.air2 - 0.2));
    const show = 1 - 0.88 * sunOn;
    if (B8_SKY.on) {
      const c = (W.sky.material as THREE.MeshBasicMaterial).color;
      if (s === 'B8') c.set(QZ.daylight).lerp(new THREE.Color(B8_SKY.tint), B8_SKY.warm).multiplyScalar(B8_SKY.level);
      else c.set(QZ.daylight).multiplyScalar(SKY_LEVEL);
    }
    W.S.update(cin, {
      t,
      ...studioBeat(ctx.clock, t),
      lights: { foh: Math.max(show, 0.3 * sunOn), down: show, mid: show, up: show, back: show, exhibit: s === 'B2' ? 1 : 0, spill: show, follow: HOSTESS_KEY.shots.includes(s) ? HOSTESS_KEY.level : 0 },
      follow: { target: HOSTESS_AT().add(V(0, HOSTESS_KEY.aimY, 0.02)), radius: HOSTESS_KEY.radius },
      special: sunOn > 0.001 ? { pos: SUN.pos, target: SUN.aim, color: SUN.color, power: SUN.power * sunOn * (B8_SKY.on && s === 'B8' ? B8_SKY.sun : 1), angle: SUN.angle } : undefined,
      haze: 1 + sunOn * (B8_SKY.on && s === 'B8' ? B8_SKY.haze : 1),
      bulbs: 1 - 0.6 * sunOn,
      chase: s === 'B1' ? 1 : 0.85,
      chaseSpeed: s === 'B1' ? 4 : 2,
      plinth: { rise: 1, dome: 1 - smooth(seg(t, T.tree - DOME_LEAD, T.tree + 0.2)), glow: s === 'B2' ? 0.8 : 0.3 },
      board: { ding: hit(t, T.ding, 0.35) },
      door: sunOn,
      curtain: sunOn,
      tower: 0.4,
    });
    W.motes.points.position.copy(W.heroLeaf).add(V(0, -0.3, -0.6));
    W.motes.update(t);
    (W.motes.mat.uniforms.uAmt as { value: number }).value = 0.7 * sunOn;
    W.motes.points.visible = sunOn > 0.01;
    W.sun.set({ from: SUN.pos, to: SUN.aim, angle: SUN.angle * 0.8, color: SUN.color, amt: SUN.haze * sunOn * (B8_SKY.on && s === 'B8' ? B8_SKY.shaft : 1), t, floor: -1, fall: 0.003 });
    gradeStudio(cin);
    if (s === 'B6' || s === 'B7') cin.grade.saturation = CANOPY_SAT;
    applyVerdictGrade(cin, v);
    // ---- the tags (posed after the shot so they face this sub-frame's camera)
    const cp = cin.camera.position;
    cin.camera.updateMatrixWorld(true);
    const camR = new THREE.Vector3(1, 0, 0).applyQuaternion(cin.camera.quaternion);
    const camU = new THREE.Vector3(0, 1, 0).applyQuaternion(cin.camera.quaternion);
    /** a point beside `p` in the camera's own right/up frame (so a tag lands where it's meant to on screen), pulled toward the lens */
    // (9:16 is narrow: sideways offsets shrink, vertical ones grow)
    const PX = cin.portrait ? 0.5 : 1;
    const PY = cin.portrait ? 1.5 : 1;
    const beside = (p: THREE.Vector3, dx: number, dy: number, pull = 0.15) => p.clone().addScaledVector(camR, dx * PX).addScaledVector(camU, dy * PY).add(cp.clone().sub(p).normalize().multiplyScalar(pull));
    const m0 = W.co2.plans[0];
    const P0 = splitPose(t, m0);
    const heroLand = m0.tSplit + 0.2 + HERO_HOLD + HERO_DOWN + 0.25;
    const hk = smooth(seg(t, T.wood2 + 0.1, T.wood2 + 0.35)) * (1 - smooth(seg(t, heroLand + 0.2, heroLand + 0.7)));
    W.halo.visible = hk > 0.01;
    W.halo.position.copy(P0.C);
    W.halo.scale.setScalar(0.22);
    (W.halo.material as THREE.SpriteMaterial).opacity = 0.55 * hk;
    W.tags.seed.pose(t, { at: top.clone().add(V(-0.1, 0.07, 0.06)), cam: cp, t0: T.seed - 0.05, show: s === 'B2' ? 1 - smooth(seg(t, T.seedEnd + 0.25, T.seedEnd + 0.5)) : 0 });
    const bt = B6_TAGS[cin.portrait ? 'p' : 'l'];
    W.tags.co2.pose(t, { at: beside(m0.leaf, bt.co2[0], bt.co2[1], bt.co2[2]), scale: bt.co2[3], cam: cp, t0: T.air2 + 0.1, show: s === 'B6' && t < T.wood2 + 0.05 ? 1 : 0 });
    W.tags.oxygen.pose(t, { at: beside(m0.leaf, bt.oxygen[0], bt.oxygen[1], bt.oxygen[2]), scale: bt.oxygen[3], cam: cp, t0: T.wood2 + 0.15, show: s === 'B6' ? 1 : 0 });
    W.tags.carbon.pose(t, { at: beside(m0.leaf, bt.carbon[0], bt.carbon[1], bt.carbon[2]), scale: bt.carbon[3], cam: cp, t0: T.wood2 + 0.3, show: s === 'B6' ? 1 : 0 });
    const nt = NOTE_TAG[cin.portrait ? 'p' : 'l'];
    W.tags.note.pose(t, { at: beside(sliceTop(), nt.dx, nt.dy, 0.1), cam: cp, t0: NOTE_SETTLED.on ? T.a2 + 0.1 - NOTE_SETTLED.lead : T.factory, show: s === 'B7' ? 1 : 0, scale: nt.scale });
  },

  shutter: (ctx, t) => (shotAt(t) === 'B2' && t > T.grows ? 0.3 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const s = shotAt(t);
    const m0 = W.co2.plans[0];
    const P0 = splitPose(t, m0);
    if (s === 'B2') W.tags.seed.leader(cin, W.top.clone().add(V(0.03, 0.02, 0)), 0.9);
    if (s === 'B6') {
      if (t < T.wood2 + 0.05) W.tags.co2.leader(cin, P0.C, 0.9 * smooth(seg(t, T.air2 + 0.15, T.air2 + 0.4)));
      W.tags.oxygen.leader(cin, P0.O1.clone().lerp(P0.O2, 0.5), 0.9 * smooth(seg(t, T.wood2 + 0.2, T.wood2 + 0.5)));
      W.tags.carbon.leader(cin, P0.C, 0.9 * smooth(seg(t, T.wood2 + 0.35, T.wood2 + 0.6)));
    }
    // (the skeptic's red ✕ stays on his shots: it carried over the cut onto the hostess singing the right answer in B5,
    // sweep 10 r3 critic item 6)
    if (s !== 'B5') {
      drawVerdict(cin, t, T.buzz1, 'buzz');
      drawVerdict(cin, t, T.buzz2, 'buzz');
    }
    // (B5: the ✓ beside her, not over her face; 9:16 above her over the board)
    drawVerdict(cin, t, T.ding, 'ding', shotAt(t) === 'B5' ? (cin.portrait ? B5_TICK.p : B5_TICK.l) : undefined);
    // B6-B7: a soft warm shade under the read-along, like the trunk's reflection on the floor (LYRIC_POOL)
    if (s === 'B6' || s === 'B7') {
      const lp = cin.portrait ? LYRIC_POOL.p : LYRIC_POOL.l;
      const c = cin.hud;
      c.save();
      c.translate(cin.W * 0.5, cin.H * lp.y);
      c.scale(cin.W * lp.rx, cin.H * lp.ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(14,10,6,${lp.a})`);
      g.addColorStop(0.55, `rgba(14,10,6,${lp.a * 0.6})`);
      g.addColorStop(1, 'rgba(14,10,6,0)');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    void ATOM;
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // (B1: on the dark left of the board, 9:16 at the foot: "Ooooh!" going out above "Bonus round!" lay on the WOULD IT? panel)
    if (s === 'B1') return { ...VOICES, ...(P ? B1_LYRIC.p : B1_LYRIC.l) };
    if (s === 'B2') return { ...VOICES, place: P ? 0.86 : 'low' };
    // 9:16: the podium's nameplate and score fill the lower frame; his words go above his head instead
    // (on the scrim's bright panel: dark ink in 9:16)
    if (s === 'B3' && P && B3_LYRIC_P.on) return { ...VOICES, place: B3_LYRIC_P.place };
    if (s === 'B4' && !P && AIR16_ON && t >= T.its - AIR_SWAP) return { ...VOICES, place: 'low', wholeByFirst: true };
    if (s === 'B4') return { ...(P ? VOICES_ON_PAPER : VOICES), place: P ? SKEPTIC_LYRIC_P : 'low', x: P ? 0.5 : 0.36 };
    if (s === 'B5' && P && AIR_ON) return { ...VOICES, ...B5_LYRIC_P };
    if (s === 'B8' && !P) return { ...VOICES, ...B8_LYRIC_L };
    // (9:16: under THE FLOOR's lit sign: at 0.86 the line's first row ran into its letters)
    if (s === 'B8') return { ...VOICES, place: B8_LYRIC_P };
    return { ...VOICES, place: P ? 0.86 : 'low' };
  },
};
export default section;
