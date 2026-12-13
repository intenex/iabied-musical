import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { clamp01, seg, smooth, easeInOutCubic, easeOutExpo, lerp, hash } from '../../../kit/anim.ts';
import { gradeOffice, OFFICE, drawSlate, tubeFlap } from '../../../heroes/hc-office.ts';
import { kickDip, kickEnv } from './kick.ts';
import { LETTER, type LetterPose } from '../../../heroes/hc-letter.ts';
import { POUR, CH_TALLY, avalanchePlan, spreadPile } from './chorus-pile.ts';
import { flightPose, streamFlap, type Landing } from './paper-flight.ts';
import { slam, inkMotion } from '../../../heroes/hc-stamp.ts';
import { VOICES } from '../look.ts';
import { CHORUS, SHARED, V4 } from '../copy.ts';
import { chTimes, type ChTimes } from './ch-time.ts';
import { getWorld, hideProps, PLACE, verdictCam, VERDICT_GRADE, STAGE_SOAK, type World } from './v4-set.ts';
import { STUDY, studyStageKey } from './v4-study.ts';
import { paperTag, EDGE, TALLY_TAG } from './v4-hud.ts';
import { slamShutter } from './slam-shutter.ts';

/**
 * CHORUS (builder C) · 79.6–93.8 · "A hundred hopes and copes".
 * Book: Ch. 5, "... AND SO ON": "We have heard, literally, more than a hundred
 * different hopes and copes"; write a hundred letters to someone with fifty
 * billion dollars and see if it works: "the fifty-billionaire does not want to
 * rationalize giving you 0.2 percent of their wealth, not the same way you
 * rationalize reasons they should want to"; "We would not be its favorite
 * things, among all things it could create."
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   A AVALANCHE  "Oh, we have a hundred hopes and copes, and each one sounds so sweet!" (chorus)
 *                held on v4's verdict (0.2% · DECLINED on the stage boards, and why); letters start
 *                to rain into the theatre on "Oh"; the camera cranes up and back over the desk as the
 *                pneumatic tube goes wild, a paper avalanche, every letter a different hope; hero
 *                letters tumble past the lens; the brass tally spins to 100+ by "copes" (GRANTED: 0)
 *   B WASTEBASKET "And each is like a begging letter to a billionaire you'll never meet!"
 *                the toy stage: his back to us at his desk, letters raining from the flies into his
 *                wastebasket until it overflows; on "billionaire" he flicks one over his shoulder
 *                into it without looking
 *   C HUNTING    "He isn't hunting for a reason, you're the one who's hunting, though!"
 *                split by the proscenium: on stage he reads THE DAILY FORTUNE (the paper hides his
 *                face), not looking; in front of the stage our magnifying glass, in a black-paper
 *                hand, hunts frantically across the letters; on "you're" focus racks to the glass
 *   D CABINET    "We would not be its favorite things!" (everyone)
 *                THE MACHINE door swings open; behind it, the glass cabinet ITS FAVOURITE THINGS lights
 *                up shelf by shelf; the camera pushes through the doorway to the one empty plinth,
 *                HUMANITY · not selected, picked out on "things"
 *   E NO ×5      "No, no, no, no, no!"
 *                five letters on the blotter, five stamps, one slam per "no", left to right
 *
 * Words: copy.ts CHORUS (+ CABINET, V4.why). Times: ch-time.ts. Set: v4-set.ts (shared with v4).
 * The cabinet: heroes/hc-cabinet.ts. The glass: ch-glass.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its line's first word */
const CUT_LEAD = 0.14;
/** C: the cut to the long shot waits until "...never meet!" has ended (round 3, the critic's row 3: cut 0.14 s before
 *  "He", the line still being sung rose to the frame's top, clipped, with the next line under it); the line before it
 *  is gone by the cut (`goneBy`), so nothing crosses it */
const C_AFTER_LINE = 0.0;
/** B: the cut to the toy stage waits until the read-along's "...sounds so sweet!" has ended (`T.c1Shown`: about 83.03,
 *  a frame before "And"), as C's cut waits for its line (round 9, the critic's defect 1: cut 0.14 s before "And", the
 *  chorus's capitals were still up and jumped from the frame's top to B's low band for five frames, 82.93-83.10: a flash
 *  of capitals on the cut). The line has gone by the cut (`goneBy`, see `lyrics`). The two shots' own moves stay keyed
 *  to the old cut time (`bKey`), so no frame outside 82.9-83.2 changes. `?sweetcut=0` shows the before */
const B_AFTER_LINE = 0.0;
const B_AFTER_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('sweetcut') !== '0';
/** lyrics: `goneBy` is the cut to B until this long after it (the chorus's line would have gone by itself well before
 *  then, so it cannot come back), then the cut to C; `wholeByFirst` is on for the same stretch (B's line is whole long
 *  before it ends) */
const GONE_B_FOR = 0.6;
/** A: v4's verdict is held until a cut to the high wide this long before "hundred" (the polish pass: it was a
 *  1.35 s crane up off the stage that whipped at ~170 px a frame); the wide then pulls back slowly (A_DRIFT, m) */
const A_CUT_LEAD = 0.06;
const A_DRIFT = new THREE.Vector3(0.05, 0.04, 0.07);
/** A: the avalanche: first letter leaves the tube this long after "Oh"; letters per second; where they land */
/** A: the tally rolls from 4 to 100 between "hundred" and "copes"; the '+' lights on "copes" */
const TALLY_FROM = 4;
const CH_TALLY_YAW = 0.3;
/** A: the high wide camera after the crane: [pos, target], landscape / portrait */
const A_WIDE = {
  land: [new THREE.Vector3(0.62, 0.62, 0.95), new THREE.Vector3(0.12, 0.02, -0.04)],
  port: [new THREE.Vector3(0.5, 0.95, 1.1), new THREE.Vector3(0.14, 0.02, -0.02)],
};
/** B: the camera in stage space [pos, target] start → end, landscape / portrait */
const B_CAM = {
  land: { from: [0.08, 0.16, 0.5], to: [0.1, 0.13, 0.4], look: [0.1, 0.07, 0.0] },
  port: { from: [0.08, 0.2, 0.66], to: [0.1, 0.17, 0.56], look: [0.1, 0.07, 0.0] },
};
/** B: he flicks the letter into the basket this long after "billionaire" starts */
const FLICK_LAG = 0.02;
/** C: the camera (offset from the theatre [x, y, z]); the glass: [distance toward him, to the left, height above
 *  the letters]; how far the aim leans from him toward the glass; the lens; landscape / portrait */
const C_CAM = {
  land: { pos: [0.08, 0.13, 0.48], glass: [0.2, 0.075, 0.075], aim: 0.5, fov: 40 },
  port: { pos: [0.04, 0.15, 0.6], glass: [0.21, 0.012, 0.08], aim: 0.52, fov: 50 },
};
/** C: hops per second of the glass from letter to letter: frantic before "you're", slower (each hope held) after */
const C_HOPS = [2.4, 1.3];
/** C: the letters spread under the glass */
/** A: the wide's lens: stopped down so the falling hopes in front of the heap read too (it was 0.004) */
const A_WIDE_AP = 0.002;
/** A: where the wide's lens is focused: the middle of the heap */
const A_FOCUS = new THREE.Vector3(0.12, 0, 0.06);
const C_SPREAD = { radius: 0.11, n: 30 };
let SPREAD: LetterPose[] | null = null;
/** C: rack focus from him to the glass starts this long before "you're" and takes RACK_C */
const RACK_C_LEAD = 0.1;
const RACK_C = 0.35;
/** C, after the rack (round 3, the critic's row 9: the glass's hope and the card under it stayed soft): the lens stops
 *  down from 0.0022 to RACK_C_AP and focuses this share of the way to the glass, between the glass and the nearer card */
const RACK_C_AP = 0.0012;
const RACK_C_NEAR = 0.92;
/** C: the glass rises this much (m) with the rack, so its hope clears the near card's edge (it cut the lower row) */
const RACK_C_LIFT = 0.016;
/** D: the door swings open over DOOR_OPEN s from "We"; the cabinet's shelves light from LIT_LAG after */
const DOOR_OPEN = 0.75;
const LIT_LAG = 0.35;
/** D: the door swings into the office, toward us (hc-office `LEAF_IN`): the cabinet stands 0.4 m behind the doorway,
 *  inside the leaf's 0.86 m sweep, so swung away it went through the cabinet's left compartments (sweep 7, 90.37-90.67) */
const DOOR_IN = true;
/** D: the flat blue light behind the door, dropped so the cabinet reads */
const BEHIND_GLOW = 0.1;
/** D: the camera's path: start, through the doorway (by "favorite"), close on the empty plinth (by "things") */
/** D: the office view eases this fraction of the way to the doorway; the cut in to the plinth comes this long
 *  before "favorite"; inside, the camera eases in from D_EASE_IN × closeOff further back */
const D_APPROACH = 0.3;
/** E: the camera's dip on each of the five NOs (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a 3 mm
 * shake per slam at full on its frame, the probe's 9:16 POP at 92.7; five full kicks in two seconds read as jitter) */
const E_DIP = 0.002;
const D_CUT_LEAD = 0.08;
const D_EASE_IN = 0.18;
const D_CAM = {
  start: new THREE.Vector3(OFFICE.door.x, 0.3, 0.6),
  door: new THREE.Vector3(OFFICE.door.x - 0.04, 0.15, -1.62),
  closeOff: new THREE.Vector3(0.03, 0.09, 0.62),
  fov: [36, 34],
};
/** D portrait: further back (round 3, the critic's row 5: inside, 1.2 m off at 54°, so the crystal and the moon globe
 *  stand whole either side of the empty plinth: at 0.78 m and 44° only HUMANITY's plinth was in the frame and the
 *  favourites the line is about were off it) (and outside: (the tall cabinet fits the tall frame through the doorway), a wider lens */
/** D portrait, inside: the aim this far (m) below the plinth's middle, so its row sits high in the frame and the lit brass
 *  edge of the shelf above stays out of the lyric (round 3) */
const D_AIM_P = -0.2;
const D_CAM_P = {
  start: new THREE.Vector3(OFFICE.door.x, 0.4, 1.0),
  door: new THREE.Vector3(OFFICE.door.x - 0.03, 0.25, -0.9),
  closeOff: new THREE.Vector3(0.0, 0.1, 1.2),
  fov: [46, 54],
};
/** E: the five cards' places on the blotter (zigzag, left to right), the camera over them */
const E_ROW = {
  centre: new THREE.Vector3(OFFICE.slots.card.x + 0.05, 0.0048, 0.13),
  spots: [
    [-0.23, 0.08],
    [-0.115, -0.09],
    [0, 0.08],
    [0.115, -0.09],
    [0.23, 0.08],
  ],
  /** portrait: a tall staggered column instead (each card's NO clear of the next card) */
  spotsP: [
    [-0.06, -0.26],
    [0.06, -0.13],
    [-0.06, 0],
    [0.06, 0.13],
    [-0.06, 0.26],
  ],
  cam: { land: new THREE.Vector3(0, 0.6, 0.5), port: new THREE.Vector3(0, 1.05, 0.34) },
};
const E_SLAM = { hover: 0.32, drop: 0.06, hold: 0.09, lift: 0.12 };
/** exposure per shot (the candlelit stage and the paper under the lamp bloom hard at 1) */
const EXPOSURE = { A: 0.95, B: 0.85, C: 0.85, D: 0.82, E: 0.85 } as const;
/** A: the wide's grade over the avalanche, landscape / portrait. (Round 3, a photosensitivity fix: in 9:16 the
 *  letters tumbling through the lamp's pool blew out and bloomed across the middle of the frame, flickering it at
 *  4.5 a second; the portrait wide is a touch darker with a smaller bloom) */
const A_WIDE_GRADE = { land: { exposure: EXPOSURE.A, bloom: 0.32, halation: 0.3 }, port: { exposure: 0.8, bloom: 0.14, halation: 0.1 } };
/** lyric placement per shot: [landscape, portrait] (fraction of the frame height) */
/** (A is lower than C: at the hand-off from v4 the outgoing line stacks above the chorus's, and at 0.19 / 0.17 it ran over
 *  the slate NO. 07 · HOPES & COPES; review r2, 79.6-79.85) */
const LYRIC = { A: [0.26, 0.29], B: [0.88, 0.86], C: [0.19, 0.17], D: [0.15, 0.14], E: [0.15, 0.14] } as const;
/** samples per shot (E: the five stamps rise close to the lens, out of focus: more samples keep their bokeh smooth) */
const SAMPLES = { A: 18, B: 9, C: 10, D: 10, E: 20 } as const;

type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
/** bKey: where the cut to B used to fall (CUT_LEAD before "And"): A's drift ends there and B's moves start there */
let S: { T: ChTimes; spans: Span[]; shots: number[]; bKey: number } | null = null;
let W: World | null = null;

function spanAt(t: number): Span {
  let s = S!.spans[0];
  for (const x of S!.spans) if (t >= x.t0) s = x;
  return s;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const stageWorld = (l: THREE.Vector3Like) => W!.theatre.stageWorld(new THREE.Vector3(l.x, l.y, l.z));
const pick = <A>(P: boolean, o: { land: A; port: A }) => (P ? o.port : o.land);

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  ap: number;
}

// ---------------------------------------------------------------- the stage, as each shot wants it
function stage(t: number, o: { rain?: number; toB?: number; basket?: number; yaw?: number; paper?: number; toss?: number; letter?: number; foot?: number; laugh?: number }) {
  const w = W!;
  w.theatre.update({ t, curtain: 1, drops: [1], footlights: o.foot ?? 0.3, glow: 0.22, stageKey: studyStageKey() });
  w.study.update({
    t,
    back: 1,
    laugh: o.laugh ?? 0,
    toss: o.toss ?? 1,
    letter: o.letter ?? 1,
    landAt: o.toss !== undefined ? STUDY.basket.clone().add(V(0, 0.03, 0)) : PLACE.stagePrint.clone().add(V(0.05, 0, 0.022)),
    march: 1,
    ants: 1,
    palace: 1,
    basket: o.basket ?? 0.25,
    paper: o.paper ?? 0,
    yaw: o.yaw,
    rain: o.rain ?? -1,
    rainToBasket: o.toB ?? 0,
  });
}

/** the avalanche, planned once (chorus-pile.ts): every letter fired from the tube up to time t, each on its lane */
let AVALANCHE: Landing[] | null = null;
function avalanche(t: number, T: ChTimes, show = true) {
  const w = W!;
  w.pile.mesh.visible = show;
  if (!show) return;
  const mouth = w.office.tubeMouth();
  if (!AVALANCHE) {
    const r = avalanchePlan(mouth, T.oh + POUR.lag);
    AVALANCHE = r.plan;
    // (how many moments of the plan still touch, and which seed made it, for seeking a clean seed: POUR.seed)
    (globalThis as { __hcAvalanche?: unknown }).__hcAvalanche = { left: r.left, seed: r.seed, mouth: mouth.pos.toArray(), dir: mouth.dir.toArray(), t0: T.oh + POUR.lag };
  }
  for (let i = 0; i < w.pile.count; i++) w.pile.pose(i, flightPose(t, AVALANCHE[i], mouth, LETTER.card.w));
  w.pile.commit();
}
/** A: the six readable hopes fall one at a time down the front of the frame, off the desk's front edge, each in its own
 *  lane, facing the lens (sweep 8: they tumbled at random near the lens, out of focus, over each other): per aspect, the
 *  lanes' x, their z (in front of the desk), the heights they fall between (above and below the frame), how long a fall
 *  takes (s), the card's size, and the gap between one card and the next (s); `flutter` (rad) */
const HERO_FALL = {
  land: { lanes: [-0.02, 0.17, 0.36, 0.55], z: 0.47, top: 0.68, bottom: 0.02, dur: 1.3, scale: 0.72, every: 0.34, flutter: 0.1 },
  port: { lanes: [0.2, 0.44], z: 0.5, top: 0.94, bottom: -0.22, dur: 1.45, scale: 0.55, every: 0.34, flutter: 0.1 },
};

// ---------------------------------------------------------------- shots
function shotA(ctx: SectionCtx, t: number, T: ChTimes, sp: Span, frameT = t): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  // the stage keeps v4's verdict; letters rain into the theatre from "Oh"
  stage(t, { rain: t - T.oh, toB: 0.25 });
  w.stagePrint.set({ amount: 1, spread: STAGE_SOAK });
  // (only once the wide is up: on the close of the verdict before the cut they'd cross the lens as a smear)
  avalanche(t, T, frameT >= T.hundred - A_CUT_LEAD);
  // the tally spins up to 100+
  const roll = clamp01((t - T.hundred) / Math.max(0.2, T.copes - T.hundred));
  const received = lerp(TALLY_FROM, 100, roll * roll);
  w.tally.set({ pos: CH_TALLY, yaw: CH_TALLY_YAW, received: t >= T.copes ? 100 : received, plus: t >= T.copes ? 1 : 0, granted: 0, glow: 0.4 });
  // the readable hopes: down the front of the frame, each in its lane
  const wide = pick(P, A_WIDE);
  const hf = P ? HERO_FALL.port : HERO_FALL.land;
  w.heroes.forEach((h, k) => {
    const u = (t - (T.hopes + 0.15 + k * hf.every)) / hf.dur;
    if (u < 0 || u > 1) return h.set({ show: 0 });
    const pos = V(hf.lanes[k % hf.lanes.length], lerp(hf.top, hf.bottom, u), hf.z);
    const dx = wide[0].x - pos.x;
    const dz = wide[0].z - pos.z;
    // flat is face up: stood up to face the lens, with a little life
    const stand = Math.PI / 2 - Math.atan2(wide[0].y - pos.y, Math.hypot(dx, dz));
    h.set({ pos, yaw: Math.atan2(dx, dz), tiltX: stand + hf.flutter * Math.sin(u * 7 + k), tiltZ: hf.flutter * 0.7 * Math.sin(u * 5 + k * 2), show: 1, scale: hf.scale });
  });
  // camera: v4's last framing (close on the verdict, verdictCam) held, creeping back a touch; a cut on
  // "hundred" to the high wide over the desk, which pulls back slowly as the avalanche grows
  const vc = verdictCam(w, P);
  const cutAt = T.hundred - A_CUT_LEAD;
  const k = frameT >= cutAt ? 1 : 0;
  const hold = easeInOutCubic(seg(t, sp.t0, cutAt));
  const drift = easeInOutCubic(seg(t, cutAt, Math.min(sp.t1, S!.bKey)));
  const inPos = vc.pos.clone().add(V(0, 0.006, 0.008).multiplyScalar(hold));
  const pos = inPos.lerp(wide[0].clone().add(A_DRIFT.clone().multiplyScalar(drift)), k);
  const tgt = vc.tgt.clone().lerp(wide[1], k);
  // (the camera pass: no kick on the tube's thunks)
  const focus = lerp(pos.distanceTo(vc.tgt), pos.distanceTo(A_FOCUS), k);
  return { pos, tgt, fov: lerp(vc.fov, P ? 46 : 36, k), focus, ap: lerp(0.0009, A_WIDE_AP, k) };
}

function shotB(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const P = ctx.cin.portrait;
  // letters rain from the flies into his basket; he flicks one in without looking
  const toss = seg(t, T.billionaire + FLICK_LAG, T.billionaire + FLICK_LAG + 0.3);
  // (keyed to bKey, not to the cut: the cut waits for the chorus's line, the rain, the basket and the creep do not)
  const k0 = S!.bKey;
  stage(t, { rain: t - (k0 - 1.2), toB: 1, basket: lerp(0.35, 1, seg(t, k0, T.meet)), toss, letter: 1 });
  const c = pick(P, B_CAM);
  const u = easeInOutCubic(seg(t, k0, sp.t1));
  const pos = stageWorld(V(lerp(c.from[0], c.to[0], u), lerp(c.from[1], c.to[1], u), lerp(c.from[2], c.to[2], u)));
  const tgt = stageWorld(V(c.look[0], c.look[1], c.look[2]));
  return { pos, tgt, fov: P ? 46 : 36, focus: pos.distanceTo(stageWorld(V(0.11, 0.06, -0.02))), ap: 0.0028 };
}

function shotC(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  // on stage: facing us behind his newspaper (raised on "He"), not looking
  stage(t, { yaw: STUDY.faceFront, paper: seg(t, T.he - 0.1, T.he + 0.35), letter: 0, basket: 1, foot: 0.4 });
  const th = PLACE.theatre;
  // camera: just above our letters, looking past our glass (low in the frame) to him on the stage (high)
  const cc = pick(P, C_CAM);
  const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
  const camPos = V(th.x + cc.pos[0], cc.pos[1], th.z + cc.pos[2]).add(V(-0.01, -0.005, -0.025).multiplyScalar(u));
  const man = stageWorld(V(STUDY.man.x, STUDY.manH * 0.72, STUDY.man.z));
  const fwd = V(man.x - camPos.x, 0, man.z - camPos.z).normalize();
  const left = V(0, 1, 0).cross(fwd).normalize();
  // the letters spread on the desk under the glass, really stacked, where the shot starts (sweep 8: tied to the moving
  // camera, the whole heap slid across the desk during the shot)
  const cam0 = V(th.x + cc.pos[0], cc.pos[1], th.z + cc.pos[2]);
  const spread = cam0.addScaledVector(fwd, cc.glass[0]).addScaledVector(left, cc.glass[1]).setY(OFFICE.slots.card.y);
  SPREAD ??= spreadPile(C_SPREAD.n, spread, C_SPREAD.radius);
  w.pile.mesh.visible = true;
  for (let i = 0; i < w.pile.count; i++) w.pile.pose(i, i < SPREAD.length ? SPREAD[i] : { pos: V(0, -5, 0), show: 0 });
  w.pile.commit();
  // the glass hops from letter to letter, pausing on each so its magnified hope can be read: frantic before
  // "you're", then slower, each hope held (C_HOPS: hops per second before / after)
  const tY = T.youre;
  const ph = t < tY ? (t - sp.t0) * C_HOPS[0] : (tY - sp.t0) * C_HOPS[0] + (t - tY) * C_HOPS[1];
  const hop = Math.floor(ph);
  const hu = smooth(clamp01((ph - hop) / (t < tY ? 0.45 : 0.3)));
  const at = (n: number) => [Math.sin(n * 2.7) * 0.03, Math.cos(n * 1.9) * 0.018] as const;
  const [ax, az] = at(hop);
  const [bx, bz] = at(hop + 1);
  const rack = smooth(seg(t, T.youre - RACK_C_LEAD, T.youre - RACK_C_LEAD + RACK_C));
  const gpos = spread
    .clone()
    .addScaledVector(left, lerp(ax, bx, hu))
    .addScaledVector(fwd, lerp(az, bz, hu))
    .add(V(0, cc.glass[2] + RACK_C_LIFT * rack + Math.sin(hu * Math.PI) * 0.008, 0));
  const view = (hop + (hu > 0.5 ? 1 : 0)) % 5;
  const yawToCam = Math.atan2(camPos.x - gpos.x, camPos.z - gpos.z);
  const elev = Math.atan2(camPos.y - gpos.y, Math.hypot(camPos.x - gpos.x, camPos.z - gpos.z));
  w.glass.set({ pos: gpos, yaw: yawToCam + Math.sin(hop * 1.3) * 0.08, tilt: Math.PI / 2 - elev, view });
  // focus: him while "He isn't hunting", then our glass from "you're"
  // (the polish pass: the aim holds on the middle of the spread; the glass hops inside a still frame instead
  // of dragging the camera after it)
  const tgt = man.clone().lerp(spread.clone().setY(spread.y + cc.glass[2]), cc.aim);
  const focus = lerp(camPos.distanceTo(man), camPos.distanceTo(gpos) * RACK_C_NEAR, rack);
  return { pos: camPos, tgt, fov: cc.fov, focus, ap: lerp(0.0022, RACK_C_AP, rack) };
}

function shotD(ctx: SectionCtx, t: number, T: ChTimes, sp: Span, frameT = t): Cam {
  const w = W!;
  // the cabinet behind the door
  const lit = seg(t, T.we + LIT_LAG, T.favorite + 0.25);
  const empty = smooth(seg(t, T.things - 0.1, T.things + 0.35));
  const glassOpen = easeInOutCubic(seg(t, T.we + LIT_LAG, T.favorite));
  w.cabinet.update({ t, glow: 1, lit, open: glassOpen, empty, frost: lerp(0.7, 0.3, glassOpen), flash: 0.3 * Math.exp(-Math.max(0, t - T.things) / 0.25) * (t > T.things ? 1 : 0) });
  // camera: from behind the desk, through the doorway, to the empty plinth
  const dc = ctx.cin.portrait ? D_CAM_P : D_CAM;
  const close = w.cabinet.emptyWorld();
  const closePos = close.clone().add(dc.closeOff);
  // (the polish pass: from the office the camera eases a little way toward the door as it swings open and the
  // shelves light; a cut on "favorite" goes in to the empty plinth, easing in on it. It used to travel the 2 m
  // through the doorway in one go at ~70 px a frame)
  const inside = frameT >= T.favorite - D_CUT_LEAD ? 1 : 0;
  const a = D_APPROACH * easeInOutCubic(seg(t, sp.t0, T.favorite - D_CUT_LEAD));
  const b = inside * easeInOutCubic(seg(t, T.favorite - D_CUT_LEAD, T.things + 0.45));
  const pos = inside ? closePos.clone().add(dc.closeOff.clone().multiplyScalar(D_EASE_IN * (1 - b))) : dc.start.clone().lerp(dc.door, a);
  const doorTgt = V(OFFICE.door.x, 0.25, OFFICE.wallZ - 0.6);
  const tgt = inside ? close.clone().add(V(0, 0.01 + (ctx.cin.portrait ? D_AIM_P : 0), 0)) : V(OFFICE.door.x, 0.35, OFFICE.wallZ).lerp(doorTgt, a / D_APPROACH);
  const focus = inside ? pos.distanceTo(close) : lerp(pos.distanceTo(V(OFFICE.door.x, 0.35, OFFICE.wallZ)), pos.distanceTo(w.cabinet.centreWorld()), smooth(seg(t, T.we, T.we + 0.6)));
  return { pos, tgt, fov: inside ? dc.fov[1] : dc.fov[0], focus, ap: inside ? 0.0025 : 0.004 };
}

function shotE(ctx: SectionCtx, t: number, T: ChTimes, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  let impact = 0;
  w.noCards.forEach((cd, k) => {
    const [dx, dz] = (P ? E_ROW.spotsP : E_ROW.spots)[k];
    const pos = E_ROW.centre.clone().add(V(dx, 0, dz));
    const s = slam(t, T.no[k], E_SLAM);
    impact = Math.max(impact, kickEnv(s.after));
    cd.set({ pos, yaw: (k % 2 ? 1 : -1) * 0.05, flex: s.flex, show: 1 });
    w.noPrints[k].set(inkMotion(t, T.no[k]));
    const st = w.stamps[k];
    st.set({ pos: pos.clone().add(V(0, 0.001, -0.012)), yaw: Math.PI / 2 + (k % 2 ? 0.05 : -0.05), ...s });
  });
  const off = pick(P, E_ROW.cam);
  const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
  const pos = E_ROW.centre.clone().add(off).add(V(0, -0.06, -0.05).multiplyScalar(u));
  pos.add(kickDip(impact, E_DIP));
  const tgt = E_ROW.centre.clone().add(V(0, 0, P ? 0.03 : -0.01));
  return { pos, tgt, fov: P ? 48 : 36, focus: pos.distanceTo(tgt), ap: 0.003 };
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    W = await getWorld(ctx);
    const T = chTimes(ctx);
    const L = T.L;
    const bKey = L[1] - CUT_LEAD;
    const cuts: { t0: number; shot: Shot }[] = [
      { t0: T.start, shot: 'A' },
      { t0: B_AFTER_ON ? Math.max(bKey, T.c1Shown + B_AFTER_LINE) : bKey, shot: 'B' },
      { t0: Math.max(L[2] - CUT_LEAD, T.Lend[1] + C_AFTER_LINE), shot: 'C' },
      { t0: L[3] - CUT_LEAD, shot: 'D' },
      { t0: L[4] - CUT_LEAD, shot: 'E' },
    ];
    const t0 = T.oh + POUR.lag;
    const shots = Array.from({ length: W.pile.count }, (_, i) => t0 + i / POUR.rate);
    S = { T, spans: cuts.map((c, i) => ({ shot: c.shot, t0: c.t0, t1: cuts[i + 1]?.t0 ?? T.end })), shots, bKey };
  },
  samples: (_ctx, t) => (S ? SAMPLES[spanAt(t).shot] : 8),
  shutter: (_ctx, t) => {
    if (!S) return 0.5;
    const sp = spanAt(t);
    // the avalanche, the dolly through the door and the five slams are fast: keep them crisp
    if (sp.shot === 'E') return slamShutter(t, S.T.no, 0.25);
    if (sp.shot === 'A') return 0.25;
    if (sp.shot === 'D') return 0.3;
    if (sp.shot === 'C') return 0.3;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const w = W;
    if (!w || !S) return;
    if (w.root.parent !== ctx.group) ctx.group.add(w.root);
    const t = sub.t;
    const cin = ctx.cin;
    const T = S.T;
    const sp = spanAt(sub.frameT);
    hideProps(w);
    w.orrery.group.visible = false;
    const door = sp.shot === 'D' ? easeOutExpo(seg(t, T.we, T.we + DOOR_OPEN)) : 0;
    let jolt = 0;
    if (sp.shot === 'E') for (const tn of T.no) jolt = Math.max(jolt, slam(t, tn, E_SLAM).jolt);
    w.office.set({ t, jolt, flap: sp.shot === 'A' ? streamFlap(t, S.shots[0], S.shots[S.shots.length - 1], (x) => tubeFlap(x, S!.shots.slice(-1))) : 0, doorOpen: door, doorIn: DOOR_IN, behindGlow: BEHIND_GLOW, show: { tray: sp.shot !== 'E' } }, sub);
    let cam: Cam;
    switch (sp.shot) {
      case 'A':
        cam = shotA(ctx, t, T, sp, sub.frameT);
        break;
      case 'B':
        cam = shotB(ctx, t, T, sp);
        break;
      case 'C':
        cam = shotC(ctx, t, T, sp);
        break;
      case 'D':
        stage(t, { basket: 1, yaw: STUDY.faceFront, paper: 1, letter: 0 });
        cam = shotD(ctx, t, T, sp, sub.frameT);
        break;
      default:
        stage(t, { basket: 1, letter: 0 });
        cam = shotE(ctx, t, T, sp);
    }
    if (sp.shot !== 'D') w.cabinet.update({ t, glow: 0, lit: 0 });
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    if (sp.shot === 'A') {
      // the opening hold keeps v4's matte verdict grade; the wide opens up (picked on the frame's time, like the cut)
      const k = sub.frameT >= T.hundred - A_CUT_LEAD ? 1 : 0;
      const g = pick(ctx.cin.portrait, A_WIDE_GRADE);
      gradeOffice(cin, { exposure: lerp(VERDICT_GRADE.exposure, g.exposure, k), bloom: lerp(VERDICT_GRADE.bloom, g.bloom, k), halation: lerp(VERDICT_GRADE.halation, g.halation, k) });
    } else gradeOffice(cin, { exposure: EXPOSURE[sp.shot] });
  },
  hud(ctx, t) {
    const w = W;
    if (!w || !S) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const T = S.T;
    const sp = spanAt(t);
    const P = cin.portrait;
    const k = P ? 1.35 : 1.15;
    drawSlate(cin);
    if (sp.shot === 'A') {
      // v4's "why", held with the verdict until the cut to the wide, then the tally's readout
      const cutAt = T.hundred - A_CUT_LEAD;
      const wa = 1 - seg(t, cutAt - 0.2, cutAt);
      if (wa > 0.01) {
        c.save();
        c.globalAlpha = wa;
        c.font = `italic 500 ${Math.round(30 * k)}px "Fraunces"`;
        c.textAlign = 'center';
        const tw = c.measureText(V4.why).width;
        const y = cin.H * (P ? 0.78 : 0.8);
        c.fillStyle = 'rgba(8,5,3,0.6)';
        c.fillRect(cin.W / 2 - tw / 2 - 20, y - 36 * k, tw + 40, 50 * k);
        c.fillStyle = '#F2EDE2';
        c.fillText(V4.why, cin.W / 2, y);
        c.restore();
      }
      // the tally tag carries over from v4 (4), then hangs from the real tally once the crane finds it
      const roll = clamp01((t - T.hundred) / Math.max(0.2, T.copes - T.hundred));
      const n = t >= T.copes ? CHORUS.tally : String(Math.round(lerp(TALLY_FROM, 100, roll * roll)));
      const tl = SHARED.tally(n, 0);
      const tp = cin.project(CH_TALLY.clone().add(V(0, 0.03, 0)));
      const kc = t >= cutAt ? 1 : 0;
      const tt = P ? TALLY_TAG.port : TALLY_TAG.land;
      const x = lerp(cin.W * tt[0], tp.x - (P ? 180 : 260), kc);
      const y = lerp(cin.H * tt[1], tp.y - (P ? 260 : 190), kc);
      paperTag(c, x, y, tl.received, tl.granted, { a: 1, k: k * lerp(0.85, 1.05, kc), anchor: kc > 0.5 ? tp : undefined, W: cin.W, H: cin.H, tilt: 0.02 });
    }
    void EDGE;
  },
  lyrics(ctx, t) {
    if (!S) return { ...VOICES };
    const sp = spanAt(t);
    const P = ctx.cin.portrait ? 1 : 0;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * (sp.shot === 'E' || sp.shot === 'D' ? 0.8 : 0.5));
    // A hangs its lines from the top ('high'): at the hand-off from v4 the outgoing line then rises only by its own
    // height and stays clear of the slate (review r2, 79.6-79.85; LYRIC.A is kept for reference)
    // goneBy: the B line has gone by the cut to C (C_AFTER_LINE); the same value for the whole section
    const cutC = S.spans.find((x) => x.shot === 'C')!.t0;
    // (round 9: and the chorus's own line has gone by the cut to B. One number serves both: the cut to B until
    // GONE_B_FOR after it, when that line is long gone either way, then the cut to C; the B line ends after both)
    const cutB = S.spans.find((x) => x.shot === 'B')!.t0;
    // (and B's own line, held to that cut a frame before its first word, is whole on the cut's frame: `wholeByFirst`,
    // for the same stretch only, so no other hand-off of the chorus changes)
    const atB = B_AFTER_ON && t < cutB + GONE_B_FOR;
    return { ...VOICES, place: sp.shot === 'A' ? 'high' : LYRIC[sp.shot][P], pulse, goneBy: atB ? cutB : cutC, ...(atB ? { wholeByFirst: true } : {}) };
  },
};
export default section;
