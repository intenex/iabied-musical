import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { COMPASS_TINT, steerPath, arcPath, type MindInstrument } from '../../../heroes/cn-compass.ts';
import { NIGHT_GRADE } from '../../../heroes/cn-world.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { chorusTimes, type ChorusTimes } from './ch-time.ts';
import { CN } from '../palette.ts';
import { chorusWorld, hideAll, HOME, type World } from './ch-set.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { drawChorusHud } from './ch-hud.ts';

/**
 * CHORUS (ch1 79.2–100.9 · ch2 144.9–166.4 · ch3 205.7–230.9): "SMART IS HOW
 * YOU STEER". One module, three variants by ctx.id (per-id state). The film's
 * spine device, the mind-instrument (heroes/cn-compass.ts), in macro, then out
 * among the minds, then back to the birds' hill.
 *
 * Book: Ch. 1, intelligence is predicting and steering; smarter people agree
 * about traffic but still drive to the park or the theatre ("through no defect
 * of their intelligence"). Ch. 5, the girl-bird: the aliens "can predict which
 * nests we'd say are correct, but they're steering to a different destination";
 * "the aliens were never aiming for our destination in the first place".
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   STEER  "Smart is how you steer"        macro on the instrument: the SMART lever pushes up on
 *                                           "Smart"; the trail across the sky grows longer,
 *                                           straighter, brighter; SMART = ENGINE
 *   NEEDLE "It's not where you steer to"    over the glass: the lever clicks up notches (on
 *                                           "not", "where", "steer"), the bowl shudders, the WANTS
 *                                           needle holds dead still; HEADING ... UNCHANGED
 *   NAME   "They could name the nest..."    the alien's pen draws our correct nest in the sky,
 *                                           eleven pebbles of light, one per beat; it glows on
 *                                           "correct": 11 ✓, IT KNOWS OUR ANSWER
 *   SWEEP  "And never build it for you"     the pen sweeps the nest away on "never"; the alien
 *                                           builds its own rings on "build", "it", "for", "you"
 *   ARROWS "They're not aiming... / never aiming here"  two identical instruments, same SMART;
 *                                           two identical arrows leave one point on "aiming",
 *                                           split on "where": OUR NEST (warm) / elsewhere;
 *                                           SAME SMART · DIFFERENT WANTS
 *   HERE   "Oh, they're not aiming... / Never here"  pull back: a sky of trails, none near
 *                                           the birds' tiny warm point
 * ch2: the drums: many minds (the flock of instruments), a sky full of trails.
 * ch3: the grown mind's blue instrument at full throttle; it draws the human
 *      constellation, never builds it; its trail crosses the sky round it; the
 *      verdict chip once; the birds' needle stays on their eleven.
 *
 * Words: copy.ts CHORUS (+ COMPASS). Times: ch-time.ts. Set: ch-set.ts.
 * Drawings: ch-light.ts. HUD: ch-hud.ts. Edit map: ../EDIT.md "Choruses (builder C)".
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
const CUT_LEAD = 0.08;
/** STEER: the lever's level before "Smart", and where it gets to by "steer" */
const SMART_IDLE = 0.06;
const SMART_STEER = 0.62;
/** NEEDLE: the lever clicks up a notch on each of these words (levels after each click) */
const NEEDLE_STEPS = [0.78, 0.9, 1.0];
/** NEEDLE: the needle's bearing shown on the readout (deg) — it never changes */
export const HEADING_DEG = 218;
/** the alien hero's heading (world direction its needle points and its trail flies) */
const HEAD_ALIEN = new THREE.Vector3(0.7, 0, -0.72).normalize();
/** the trail: length range (m) and the arc that lifts it into the sky */
const TRAIL_LEN = [3, 75];
const TRAIL_ARC = 0.42;
/** STEER camera [start pos, end pos, target] per aspect */
const STEER_CAM = {
  land: [new THREE.Vector3(1.32, 1.25, 2.32), new THREE.Vector3(1.16, 1.17, 2.04), new THREE.Vector3(0.42, 0.58, -0.2)],
  port: [new THREE.Vector3(1.55, 1.75, 3.0), new THREE.Vector3(1.38, 1.62, 2.66), new THREE.Vector3(0.18, 0.9, -0.1)],
};
/**
 * The sky shots are laid out in a STAGE frame: f = the look direction (chosen to face the dark
 * sky off the Milky Way's band, beside its pole), r = screen right, u = up; positions are
 * [r, u, f] from the instrument at the origin.
 */
const NAME_F = new THREE.Vector3(0.92, 0, 0.38).normalize();
const ARROWS_F = new THREE.Vector3(-0.92, 0, -0.3).normalize();
/** NAME / SWEEP, per aspect: the nest, the rings (its own structure), the camera [posA, posB, target NAME, target SWEEP] */
const NAME_STAGE = {
  land: { nest: [-0.6, 3.0, 6.4], rings: [3.6, 2.9, 7.6], cam: [[-0.75, 0.62, -3.1], [-0.62, 0.7, -2.8], [0.25, 1.95, 3.5], [0.9, 2.05, 3.6]] },
  port: { nest: [-0.1, 4.0, 6.4], rings: [1.5, 6.9, 8.4], cam: [[-0.55, 0.7, -3.9], [-0.45, 0.78, -3.6], [0.15, 2.6, 3.5], [0.4, 2.9, 3.6]] },
};
const NEST_SIZE = 1.45;
/** NAME: each stone's pen time is split: outline (this share), then the hop to the next */
const STONE_DRAW = 0.8;
const RINGS_SIZE = 1.25;
/** ARROWS: the two instruments' half-gap; per aspect: launch point, OUR NEST, the other's structure, climb, bow, camera [posA, posB, target] */
const PAIR_GAP = 0.62;
const ARROWS_STAGE = {
  land: { from: [0, 1.2, 0.25], our: [-5.2, 4.7, 9.5], other: [5.4, 4.3, 9.5], ringS: 1.25, climb: 1.7, bow: 1.4, cam: [[0, 0.95, -4.7], [0, 0.98, -4.3], [0, 2.55, 6]] },
  port: { from: [0, 1.2, 0.25], our: [-2.5, 8.2, 9.5], other: [2.6, 5.4, 9.5], ringS: 1.05, climb: 2.2, bow: 0.9, cam: [[0, 1.1, -5.8], [0, 1.15, -5.3], [0, 3.4, 6]] },
};
/** HERE: how long the pull-back takes from the cut (s), and the camera [pos from, pos to, target from, target to] */
const HERE_PULL = 3.4;
/** HERE: the camera's height above the grass at the start and the end of the pull-back (m) */
const HERE_CLEAR = [0.36, 3.4];
const HERE_CAM = {
  land: [new THREE.Vector3(1.25, 0.32, 2.3), new THREE.Vector3(2.2, -3.6, 38), new THREE.Vector3(0.3, 0.42, 0.1), new THREE.Vector3(0.2, 3.6, 0)],
  port: [new THREE.Vector3(1.1, 0.38, 2.7), new THREE.Vector3(1.8, -3.4, 36), new THREE.Vector3(0.3, 0.5, 0.1), new THREE.Vector3(0.2, 7.2, 0)],
};
/** the base grade (start from the world's night look) */
const GRADE = { ...NIGHT_GRADE, bloom: 0.36, vignette: 0.45 };

export type Shot = 'steer' | 'needle' | 'name' | 'sweep' | 'arrows' | 'here';
export interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
export interface State {
  T: ChorusTimes;
  spans: Span[];
}
const states = new Map<string, State>();
let world: World | null = null;

function buildState(ctx: SectionCtx): State {
  const T = chorusTimes(ctx);
  const S: { t0: number; shot: Shot }[] = [
    { t0: T.start, shot: 'steer' },
    { t0: T.L[1] - CUT_LEAD, shot: 'needle' },
    { t0: T.L[2] - CUT_LEAD, shot: 'name' },
    { t0: T.L[3] - CUT_LEAD, shot: 'sweep' },
    { t0: T.L[4] - CUT_LEAD, shot: 'arrows' },
    { t0: T.L[6] - CUT_LEAD, shot: 'here' },
  ];
  const spans = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end }));
  return { T, spans };
}
export function spanAt(S: State, t: number): Span {
  let s = S.spans[0];
  for (const x of S.spans) if (t >= x.t0) s = x;
  return s;
}

// ---------------------------------------------------------------- the levers over time
/** the hero's SMART level at t (STEER pushes it up; NEEDLE clicks it up in notches) */
export function smartAt(T: ChorusTimes, t: number) {
  if (t < T.smart) return SMART_IDLE;
  if (t < T.L[1] - CUT_LEAD) {
    const u = seg(t, T.smart, T.steer + 0.12);
    return lerp(SMART_IDLE, SMART_STEER, easeInOutCubic(u)) + 0.03 * hit(t, T.steer + 0.12, 0.08) * Math.sin((t - T.steer - 0.12) * 40);
  }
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
/** the hero's kick (lever clicks) at t */
export function kickAt(T: ChorusTimes, t: number) {
  return hit(t, T.steer + 0.12, 0.12) + hit(t, T.not2 + 0.12, 0.12) + hit(t, T.where2 + 0.12, 0.12) + hit(t, T.steer2 + 0.12, 0.12);
}

// ---------------------------------------------------------------- helpers
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
/** a stage frame: world point from [r, u, f] (f = look direction, r = screen right, u = up) */
function stage(F: THREE.Vector3) {
  const f = F.clone().normalize();
  const r = new THREE.Vector3().crossVectors(f, V3(0, 1, 0)).normalize();
  return (p: number[]) => V3(0, 0, 0).addScaledVector(r, p[0]).addScaledVector(V3(0, 1, 0), p[1]).addScaledVector(f, p[2]);
}
const SN = stage(NAME_F);
const SA = stage(ARROWS_F);
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}

/** the hero's trail: from the bezel along the needle, lifted into a long sky-arc */
function poseSteerTrail(W: World, inst: MindInstrument, smart: number, t: number, seed: number, color?: THREE.ColorRepresentation) {
  const dir = inst.headingDir();
  const from = inst.anchor('dial').addScaledVector(dir, 0.46 * inst.group.scale.x).add(V3(0, 0.05 * inst.group.scale.x, 0));
  const len = lerp(TRAIL_LEN[0], TRAIL_LEN[1], smart);
  W.steer.setPoints(steerPath(from, dir, { length: len, straight: 0.12 + 0.88 * smart, seed, arc: TRAIL_ARC }));
  // the head flies out ahead as the engine strengthens; the start stays tethered to the instrument
  W.steer.update({ draw: clamp01(0.22 + 0.78 * smart), bright: 0.45 + 2.6 * smart, width: 2.2 + 5.5 * smart, head: 0.6 + 0.6 * smart, color: color ?? COMPASS_TINT.alien, fade: 0.06 });
}

/** the light nest's pen: from the instrument up to the first stone, then round every stone in turn */
function penPlan(W: World, T: ChorusTimes, from: THREE.Vector3) {
  const pts: THREE.Vector3[] = [from.clone()];
  const marks: { t: number; len: number }[] = [];
  const first = W.nest.outlineWorld(0, 14);
  const mid = mix3(from, first[0], 0.5).add(V3(0, 1.1, 0));
  pts.push(mid);
  const dt = (T.correct - T.name) / 11;
  const lenTo = () => {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += pts[i].distanceTo(pts[i - 1]);
    return s;
  };
  marks.push({ t: T.L[2] - CUT_LEAD, len: 0 });
  for (let i = 0; i < 11; i++) {
    const o = W.nest.outlineWorld(i, 14);
    pts.push(o[0]);
    marks.push({ t: T.name + i * dt, len: lenTo() });
    for (let k = 1; k < o.length; k++) pts.push(o[k]);
    marks.push({ t: T.name + (i + STONE_DRAW) * dt, len: lenTo() });
  }
  const total = lenTo();
  return { pts, marks, total, dt };
}
function penDraw(plan: ReturnType<typeof penPlan>, t: number) {
  const m = plan.marks;
  if (t <= m[0].t) return 0;
  for (let i = 0; i + 1 < m.length; i++) {
    if (t < m[i + 1].t) {
      const u = (t - m[i].t) / (m[i + 1].t - m[i].t);
      return lerp(m[i].len, m[i + 1].len, u) / plan.total;
    }
  }
  return 1;
}

// ---------------------------------------------------------------- the shots
function pose(ctx: SectionCtx, S: State, sp: Span, t: number, sub: SubFrame): Cam {
  const W = world!;
  const T = S.T;
  const cin = ctx.cin;
  const P = cin.portrait;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  const A = W.alien;
  // default light rig: the moon key from the upper left, a cool rim behind, a warm kicker low right
  const rig = (centre: THREE.Vector3, s = 1) => {
    W.key.position.copy(centre).add(V3(-2.2 * s, 3.2 * s, 2.4 * s));
    W.key.target.position.copy(centre);
    W.key.intensity = 3.0;
    W.rim.position.copy(centre).add(V3(1.8 * s, 1.6 * s, -3 * s));
    W.rim.target.position.copy(centre);
    W.rim.intensity = 4.5;
    W.warm.position.copy(centre).add(V3(1.4 * s, 0.1 * s, 1.0 * s));
    W.warm.intensity = 1.1 * s * s;
    W.fill.intensity = 0.22;
  };
  const place = (m: MindInstrument, x = 0, yaw = 0) => {
    m.group.visible = true;
    m.group.position.set(x, 0, 0);
    m.group.scale.setScalar(1);
    m.group.rotation.set(0, yaw, 0);
  };
  switch (sp.shot) {
    case 'steer': {
      place(A);
      const smart = smartAt(T, t);
      const kick = kickAt(T, t);
      A.update(t, { smart, wantsAt: V3(0, 0.5, 0).addScaledVector(HEAD_ALIEN, 100), sway: 0.25 + 0.6 * smart, kick });
      rig(V3(0, 0.5, 0));
      poseSteerTrail(W, A, smart, t, 2);
      // camera: 3/4 front-right, a slow push; the instrument right of centre, the sky to the left for the trail
      const pos = P ? mix3(STEER_CAM.port[0], STEER_CAM.port[1], e) : mix3(STEER_CAM.land[0], STEER_CAM.land[1], e);
      const tgt = P ? STEER_CAM.port[2] : STEER_CAM.land[2];
      const c: Cam = { pos, tgt, fov: P ? 44 : 30, ap: 0.01 };
      c.focus = pos.distanceTo(V3(0.15, 0.5, 0.05));
      c.pos.add(shake(t, 0.004 * kick, 1));
      return c;
    }
    case 'needle': {
      place(A);
      const smart = smartAt(T, t);
      const kick = kickAt(T, t);
      A.update(t, { smart, wantsAt: V3(0, 0.5, 0).addScaledVector(HEAD_ALIEN, 100), sway: 0.5 + 0.8 * kick, kick });
      rig(V3(0, 0.5, 0));
      poseSteerTrail(W, A, smart, t, 2);
      // over the glass, looking down the needle; a slow drift round the dial
      const dial = A.anchor('dial');
      const hd = Math.atan2(HEAD_ALIEN.x, HEAD_ALIEN.z);
      const ang = hd + Math.PI + lerp(0.12, -0.04, e);
      const dist = P ? 1.3 : 1.05;
      const el = P ? 1.02 : 0.92;
      const pos = dial.clone().add(V3(Math.sin(ang) * dist * Math.cos(el), Math.sin(el) * dist, Math.cos(ang) * dist * Math.cos(el)));
      const tgt = dial.clone().addScaledVector(HEAD_ALIEN, P ? 0.02 : 0.05);
      const c: Cam = { pos, tgt, fov: P ? 40 : 32, ap: 0.006 };
      c.focus = pos.distanceTo(A.anchor('needle'));
      c.pos.add(shake(t, 0.006 * kick, 2));
      return c;
    }
    case 'name':
    case 'sweep': {
      place(A, 0, Math.atan2(NAME_F.x, NAME_F.z) - 0.6);
      const st = P ? NAME_STAGE.port : NAME_STAGE.land;
      const ringsAt = SN(st.rings);
      const nestAt = SN(st.nest);
      A.update(t, { smart: 1, wantsAt: ringsAt, sway: 0.3 });
      rig(V3(0, 0.5, 0));
      const cam0 = st.cam.map(SN);
      // the light nest faces the camera
      const N = W.nest;
      N.group.visible = true;
      N.group.position.copy(nestAt);
      N.group.scale.setScalar(NEST_SIZE);
      N.group.lookAt(cam0[0]);
      const from = A.anchor('dial').add(V3(0, 0.12, 0));
      const plan = penPlan(W, T, from);
      const drawn = clamp01((t - T.name) / (T.correct - T.name)) * 11;
      const glowOn = smooth(seg(t, T.correct, T.correct + 0.25));
      const flash = hit(t, T.correct + 0.05, 0.3);
      const sweep = sp.shot === 'sweep' ? smooth(seg(t, T.never4 - 0.04, T.never4 + 0.9)) : 0;
      N.update({ t, drawn: t >= T.correct ? 11 : drawn, fill: glowOn, flash, sweep, sweepDir: V3(-1, 0.5, 0.1) });
      // the alien's own structure: in SWEEP it is built ring by ring on "build", "it", "for", "you"
      const R2 = W.rings;
      R2.group.position.copy(ringsAt);
      R2.group.scale.setScalar(RINGS_SIZE);
      R2.group.lookAt(cam0[1]);
      if (sp.shot === 'name') {
        W.pen.setPoints(plan.pts);
        const d = penDraw(plan, t);
        W.pen.update({ draw: d, tail: Math.max(0, d - 0.1), bright: 1.8 * (1 - seg(t, T.correct + 0.15, T.correct + 0.5)), width: 3.4, head: 1, fade: 0.1, color: '#EEF2FF' });
      } else {
        const c = N.centreWorld();
        const R = NEST_SIZE * 1.5;
        const toRings = ringsAt.clone().sub(c).normalize();
        // the pen comes back across the nest, right to left, and flings the stones away
        const sweepPts = [c.clone().addScaledVector(toRings, R * 0.9).add(V3(0, -0.4, 0)), c.clone().add(V3(0.2 * R, -0.12, 0.1)), c.clone().add(V3(-0.7 * R, 0.25, 0)), c.clone().add(V3(-1.5 * R, 0.9, -0.4))];
        W.pen.setPoints(sweepPts);
        const d = smooth(seg(t, T.never4 - 0.14, T.never4 + 0.3));
        W.pen.update({ draw: d, tail: Math.max(0, d - 0.5), bright: 2.4 * (1 - seg(t, T.never4 + 0.3, T.never4 + 0.7)), width: 7, head: 1, color: '#EEF2FF' });
        // then its own trail flies to its own structure and builds it, word by word
        const steerFrom = A.anchor('dial').add(V3(0, 0.12, 0));
        W.steer.setPoints(arcPath(steerFrom, ringsAt, { lift: V3(0, 1.0, 0) }));
        const sd = smooth(seg(t, T.never4 + 0.15, T.build + 0.05));
        W.steer.update({ draw: sd, bright: 2.0, width: 4.5, head: 1, color: COMPASS_TINT.alien, fade: 0.04 });
        R2.group.visible = true;
        const marks = [T.build, T.it4, T.for4, T.you4, T.Lend[3] + 0.1];
        let built = 0;
        for (let k = 0; k < marks.length; k++) built += smooth(seg(t, marks[k] - 0.02, marks[k] + 0.3));
        R2.update({ t, built, spin: (t - T.build) * 0.5 });
      }
      // camera: the instrument low in the foreground, the nest up in the sky; SWEEP eases a little right
      const k = sp.shot === 'sweep' ? easeInOutCubic(seg(t, T.never4, T.Lend[3])) : 0;
      const drift = sp.shot === 'name' ? e : 1;
      const pos = mix3(cam0[0], cam0[1], 0.5 * drift + 0.5 * k);
      const tgt = mix3(cam0[2], cam0[3], k);
      const c: Cam = { pos, tgt, fov: P ? 56 : 40, ap: 0.008 };
      c.focus = lerp(pos.distanceTo(V3(0, 0.5, 0)), pos.distanceTo(nestAt), 0.35);
      return c;
    }
    case 'arrows': {
      // two identical instruments side by side, facing us: the birds' (left) and an alien's (right); same SMART
      const B = W.birds;
      const A2 = W.alien2;
      const face = Math.atan2(-ARROWS_F.x, -ARROWS_F.z);
      const st = P ? ARROWS_STAGE.port : ARROWS_STAGE.land;
      for (const [m, side] of [
        [B, -1],
        [A2, 1],
      ] as const) {
        m.group.visible = true;
        m.group.position.copy(SA([side * PAIR_GAP, 0, 0]));
        m.group.scale.setScalar(1);
        m.group.rotation.set(0, face - side * 0.32, 0);
      }
      const from = SA(st.from);
      const our = SA(st.our);
      const other = SA(st.other);
      B.update(t, { smart: 1, wantsAt: our, mark: B.bearingTo(our), sway: 0.15 });
      A2.update(t, { smart: 1, wantsAt: other, sway: 0.15 });
      rig(V3(0, 0.5, 0).addScaledVector(ARROWS_F, -0.2), 1.3);
      // the warm kicker sits by the birds' instrument (warm = theirs)
      W.warm.position.copy(SA([-1.6, 0.4, -0.9]));
      W.warm.intensity = 0.9;
      // its own structure, where the other arrow lands
      const R2 = W.rings;
      R2.group.visible = true;
      R2.group.position.copy(other);
      R2.group.scale.setScalar(st.ringS);
      const cam = st.cam.map(SA);
      R2.group.lookAt(cam[0]);
      R2.update({ t, built: 5, spin: (t - T.build) * 0.5, k: 0.8 });
      // the arrows: one point, the same climb (identical), then they part on "where"
      const up = V3(0, 1, 0).addScaledVector(ARROWS_F, 0.35).normalize();
      const split = from.clone().addScaledVector(up, st.climb);
      const R = new THREE.Vector3().crossVectors(ARROWS_F, V3(0, 1, 0)).normalize();
      const build = (to: THREE.Vector3, side: number) => [from.clone(), from.clone().addScaledVector(up, st.climb * 0.5).addScaledVector(R, side * 0.03), split.clone().addScaledVector(R, side * 0.12), mix3(split, to, 0.45).addScaledVector(R, side * st.bow).add(V3(0, st.bow * 0.4, 0)), to];
      W.arrows[0].setPoints(build(our, -1));
      W.arrows[1].setPoints(build(other, 1));
      const launch = T.aiming5 - 0.04;
      // equal speed: the same climb by "where", the split, both arrive by the end of the line
      const d = t < T.where5 ? 0.42 * easeInOutCubic(seg(t, launch, T.where5)) : 0.42 + 0.58 * smooth(seg(t, T.where5, T.Lend[4] + 0.2));
      for (const a of W.arrows) a.update({ draw: d, tail: 0, bright: 2.2, width: 6.5, head: 1.1, color: '#EEF2FF', fade: 0.03, taper: 0.15 });
      W.star.mesh.visible = true;
      W.star.place(our);
      W.star.mesh.userData.at = our.clone();
      W.star.update({ t, glow: 0.9 + 0.5 * hit(t, T.were5, 0.4) + 1.0 * hit(t, T.here6, 0.5), size: 34 });
      // camera: low behind the pair, looking up into the sky; a slow push
      const pos = mix3(cam[0], cam[1], e);
      const c: Cam = { pos, tgt: cam[2], fov: P ? 58 : 42, ap: 0.006 };
      c.focus = pos.distanceTo(V3(0, 0.6, 0));
      return c;
    }
    case 'here':
    default: {
      // back to the birds' hill: from the two of them by their warm nest, up and back until the hill is a
      // tiny warm point under a sky crossed by other minds' trails, none of them near it
      W.sky.mesh.visible = false;
      W.key.intensity = W.rim.intensity = W.warm.intensity = W.fill.intensity = 0;
      W.hill.group.visible = true;
      const k = easeInOutCubic(seg(t, sp.t0, sp.t0 + HERE_PULL));
      const H0 = P ? HERE_CAM.port : HERE_CAM.land;
      // the camera rides the slope: always HERE_CLEAR above the grass (never through it)
      const pos = mix3(H0[0], H0[1], k);
      pos.y = groundY(pos.x, pos.z) + lerp(HERE_CLEAR[0], HERE_CLEAR[1], Math.sqrt(k));
      const tgt = mix3(H0[2], H0[3], k);
      const home = V3(HOME.x, groundY(HOME.x, HOME.z), HOME.z);
      W.home.update({ t, count: 11, glow: 1, flash: 0.6 * hit(t, T.never8, 0.4) });
      // the nest's warmth seen from far off: a tiny warm point on the crest (pulses on "Never")
      W.heads.mesh.visible = true;
      for (let i = 1; i < W.heads.n; i++) W.heads.hide(i);
      W.heads.set(0, home.clone().add(V3(0, 0.22, 0)), { size: lerp(10, 26, k) * (1 + 0.5 * hit(t, T.never8, 0.5)), color: new THREE.Color(CN.ember).multiplyScalar(lerp(0.25, 1.6, k)), spikes: 0.3 * k });
      W.heads.commit();
      W.him.pose({ t, pos: home.clone().add(V3(-0.32, 0, 0.1)), yaw: 0.5, action: 'lie', look: home.clone().add(V3(0, 4, -6)) });
      W.her.pose({ t, pos: home.clone().add(V3(0.3, 0, 0.16)), yaw: -0.4, action: 'lie', look: home.clone().add(V3(0, 4, -6)) });
      for (let i = 0; i < W.skyTrails.length; i++) {
        const tr = W.skyTrails[i];
        const a = i * 2.39;
        const far = 160 + 120 * ((i * 0.618) % 1);
        const from = V3(Math.cos(a) * far, 70 + 90 * ((i * 0.37) % 1), -120 + Math.sin(a) * far * 0.6);
        const dir = V3(Math.cos(a + 1.7), 0.08 * Math.sin(i * 1.3), Math.sin(a + 1.7) * 0.5);
        tr.setPoints(steerPath(from, dir, { length: 260, straight: 0.97, seed: i }));
        tr.update({ draw: clamp01(0.25 + (t - sp.t0) * 0.12 + ((i * 0.31) % 1) * 0.5), tail: 0, bright: 1.3, width: 3, head: 0.9, color: COMPASS_TINT.alien, defocus: 0 });
      }
      return { pos, tgt, fov: P ? 54 : 38, ap: lerp(0.01, 0.002, k), focus: pos.distanceTo(home) };
    }
  }
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    world = await chorusWorld(ctx.cin);
    states.set(ctx.id, buildState(ctx));
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 8;
    const sp = spanAt(S, t);
    return sp.shot === 'steer' || sp.shot === 'needle' ? 10 : 8;
  },
  shutter: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    const sp = spanAt(S, t);
    if (sp.shot === 'arrows') return 0.35;
    // the pull-back tilts up: a shorter shutter keeps the stars points, not streaks
    if (sp.shot === 'here' && t < sp.t0 + HERE_PULL) return 0.22;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S) return;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    const t = sub.t;
    const cin = ctx.cin;
    // the shot is chosen by the FRAME's time: a cut inside a frame's shutter must not blend two shots
    const sp = spanAt(S, sub.frameT);
    hideAll(W);
    const cam = pose(ctx, S, sp, t, sub);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    if (sp.shot === 'here') W.hill.update(cin, { t, sub, wind: 0.8, sky: { sol: 0.35 }, grassAt: { x: HOME.x, z: HOME.z }, clear: [{ x: HOME.x, z: HOME.z, r: 0.5 }] });
    else W.sky.update(cin, t, { space: 1, defocus: 0, stars: 0.85, milky: 0.9 }, sub);
    cin.scene.background = new THREE.Color(0x020306);
    Object.assign(cin.grade, GRADE);
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    drawChorusHud(ctx, world, S, spanAt(S, t), t);
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return undefined;
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.6);
    switch (sp.shot) {
      case 'steer':
        return { place: P ? 0.86 : 0.88, x: P ? 0.5 : 0.36, theme: 'night', pulse };
      case 'needle':
        return { place: P ? 0.88 : 0.9, theme: 'night', pulse };
      case 'arrows':
        return { place: P ? 0.84 : 0.88, theme: 'night', pulse };
      case 'here':
        return { place: P ? 0.88 : 0.9, theme: 'night', pulse };
      default:
        return { place: P ? 0.86 : 0.88, theme: 'night', pulse };
    }
  },
};
export default section;
