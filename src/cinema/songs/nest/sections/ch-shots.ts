import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { BIRD_STAR, COMPASS_TINT, steerPath, arcPath, type MindInstrument } from '../../../heroes/cn-compass.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import type { ChorusTimes } from './ch-time.ts';
import { HOME, type World } from './ch-set.ts';
import type { LightNest } from './ch-light.ts';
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
/** NAME / SWEEP per aspect: the nest, the rings (its own structure), camera [posA, posB, target NAME, target SWEEP] */
const NAME_STAGE = {
  land: { nest: [-0.6, 3.0, 6.4], rings: [3.6, 2.9, 7.6], cam: [[-0.75, 0.62, -3.1], [-0.62, 0.7, -2.8], [0.25, 1.95, 3.5], [0.9, 2.05, 3.6]] },
  port: { nest: [-0.1, 4.0, 6.4], rings: [1.5, 6.9, 8.4], cam: [[-0.55, 0.7, -3.9], [-0.45, 0.78, -3.6], [0.15, 2.6, 3.5], [0.4, 2.9, 3.6]] },
};
/** ch2 NAME / SWEEP: two more minds [instrument, nest, rings] per aspect */
const MORE_MINDS = {
  land: [
    { at: [4.6, 1.0, 9.0], nest: [4.4, 4.2, 12.5], rings: [8.6, 4.6, 15] },
    { at: [-5.2, 2.6, 12], nest: [-5.4, 6.4, 16.5], rings: [-9.5, 6.6, 20] },
  ],
  port: [
    { at: [1.6, 1.6, 9.5], nest: [1.4, 7.0, 13], rings: [2.6, 10.5, 17] },
    { at: [-1.8, 2.4, 11], nest: [-1.6, 9.6, 16], rings: [-2.8, 13.4, 21] },
  ],
};
const NEST_SIZE = 1.45;
/** NAME / SWEEP: the hero's turn from facing the camera (rad) */
const HERO_TURN = 0.55;
const MORE_NEST_SIZE = 1.25;
const RINGS_SIZE = 1.25;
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
export const ARROWS_PULL = [0.15, 0.95];
/** ch2 ARROWS: the birds' flock (warm arrows that fly together) and the fan of other minds */
const FLOCK_ARROWS = 6;
const FAN_ARROWS = 8;
/** ch3 ARROWS per aspect: YOUR NEST (the city, centre and width) and the grown trail's sweep across the whole sky */
const CITY_ARROWS = {
  land: { city: [-1.9, 3.9, 8.5], w: 5.6, sweep: [[1.2, 0.9, 0.2], [2.4, 3.0, 3.5], [3.6, 7.8, 8.0], [-1.0, 9.2, 11.5], [-9.0, 7.0, 13.0], [-16, 4.0, 14]] },
  port: { city: [-0.3, 5.4, 8.5], w: 3.8, sweep: [[1.0, 0.9, 0.2], [2.0, 3.2, 3.5], [2.6, 9.6, 8.0], [-0.6, 11.4, 11.5], [-5.0, 13.0, 13.0], [-9, 14.0, 14]] },
};
/** HERE: the pull-back's length (s), camera [pos from, pos to, target from, target to], height above the grass [from, to] */
export const HERE_PULL = 3.4;
const HERE_CAM = {
  land: [new THREE.Vector3(1.25, 0.32, 2.3), new THREE.Vector3(2.2, -3.6, 38), new THREE.Vector3(0.3, 0.42, 0.1), new THREE.Vector3(0.2, 3.6, 0)],
  port: [new THREE.Vector3(1.1, 0.38, 2.7), new THREE.Vector3(1.8, -3.4, 36), new THREE.Vector3(0.3, 0.5, 0.1), new THREE.Vector3(0.2, 7.2, 0)],
};
const HERE_CLEAR = [0.36, 3.4];
/** HERE: other minds' trails in the sky (ch1, ch2, ch3) */
const HERE_TRAILS = [12, 24, 0];
/** ch3 HERE: the birds' instrument on a stone by their nest (world offset from the nest, its size) and the macro start */
const BIRDS_INST = { at: new THREE.Vector3(-0.42, 0.0, 0.32), size: 0.3 };
/** ch3 HERE: the crane's height above the grass [start, end] (m) and the extra tilt up to the sky (m at the target) */
const HERE3_CLEAR = [1.1, 4.2];
const HERE3_TILT = 2.2;
const HERE3_CAM = {
  land: [new THREE.Vector3(-0.1, 0.42, 0.95), new THREE.Vector3(-0.36, 0.17, 0.32)],
  port: [new THREE.Vector3(-0.15, 0.52, 1.15), new THREE.Vector3(-0.36, 0.2, 0.32)],
};
/** ch3: the grown trail across the whole sky over the hill (world points, high and far) */
const SKY_SWEEP = [new THREE.Vector3(-300, 38, -150), new THREE.Vector3(-120, 82, -180), new THREE.Vector3(60, 92, -175), new THREE.Vector3(240, 68, -120), new THREE.Vector3(360, 30, -20)];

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
/** the hero's kick (lever clicks) at t */
export function kickAt(T: ChorusTimes, t: number) {
  return hit(t, T.steer + 0.12, 0.12) + hit(t, T.not2 + 0.12, 0.12) + hit(t, T.where2 + 0.12, 0.12) + hit(t, T.steer2 + 0.12, 0.12);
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
/** a light nest's pen: from the mind up to the first stone, then round every stone in turn */
function penPlan(nest: LightNest, from: THREE.Vector3, t0: number, tName: number, tCorrect: number): PenPlan {
  const pts: THREE.Vector3[] = [from.clone()];
  const marks: { t: number; len: number }[] = [];
  const first = nest.outlineWorld(0, 14);
  pts.push(mix3(from, first[0], 0.5).add(V3(0, 1.1, 0)));
  const dt = (tCorrect - tName) / 11;
  const lenTo = () => {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += pts[i].distanceTo(pts[i - 1]);
    return s;
  };
  marks.push({ t: t0, len: 0 });
  for (let i = 0; i < 11; i++) {
    const o = nest.outlineWorld(i, 14);
    pts.push(o[0]);
    marks.push({ t: tName + i * dt, len: lenTo() });
    for (let k = 1; k < o.length; k++) pts.push(o[k]);
    marks.push({ t: tName + (i + STONE_DRAW) * dt, len: lenTo() });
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
      const kick = kickAt(T, t);
      H.update(t, { smart, wantsAt: V3(0, 0.5, 0).addScaledVector(HEAD, 100), sway: 0.25 + 0.6 * smart, kick, glow: v === 2 ? 0.85 + 0.3 * smart : 1 });
      rig(W, V3(0, 0.5, 0));
      const arc = P ? TRAIL_ARC.port : TRAIL_ARC.land;
      poseTrail(W.steer, H, smart, 2, arc, tintOf(v, 'steer'), { ...(v === 2 ? GROWN_TRAIL : {}), rise: P ? TRAIL_RISE.port : TRAIL_RISE.land });
      if (v === 1) skyOfMinds(W, T, t, P);
      const cam = P ? STEER_CAM.port : STEER_CAM.land;
      const pos = mix3(cam[0], cam[1], e);
      const c: Cam = { pos, tgt: cam[2], fov: P ? 50 : 30, ap: 0.01 };
      c.focus = pos.distanceTo(V3(0.15, 0.5, 0.05));
      c.pos.add(shake(t, 0.004 * kick + (v === 1 ? 0.003 * ctx.clock.audio.kickP(t) : 0), 1));
      return c;
    }
    case 'needle': {
      const H = heroOf(W, v, 'needle');
      place(H, O);
      const smart = smartAt(T, t);
      const kick = kickAt(T, t);
      const tgt = V3(0, 0.5, 0).addScaledVector(HEAD, 100);
      H.update(t, { smart, wantsAt: tgt, mark: v === 1 ? H.bearingTo(tgt) : 0, sway: 0.5 + 0.8 * kick, kick });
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
      c.pos.add(shake(t, 0.006 * kick, 2));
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

function poseNameSweep(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span, t: number, e: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  const H = v === 2 ? W.grown : W.alien;
  // the hero faces us, three-quarters, so its dial and throttle read
  place(H, O0, Math.atan2(-NAME_F.x, -NAME_F.z) + HERO_TURN);
  const st = P ? NAME_STAGE.port : NAME_STAGE.land;
  const ringsAt = SN(st.rings);
  const nestAt = SN(st.nest);
  H.update(t, { smart: 1, wantsAt: ringsAt, sway: 0.3 });
  rig(W, V3(0, 0.5, 0));
  const cam0 = st.cam.map(SN);
  const from = H.anchor('dial').add(V3(0, 0.12, 0));
  const sweeping = sp.shot === 'sweep';
  const penCol = v === 2 ? '#8FB4FF' : '#EEF2FF';
  if (v === 2) {
    // ch3: it can draw OUR world, the human constellation, and it glows warm on "correct"...
    const C = W.city;
    C.group.visible = true;
    C.place(nestAt, cam0[1].clone().sub(nestAt).normalize(), P ? CITY_SIZE.port : CITY_SIZE.land);
    // each part of our world forms on its own word, quickly (the stars fly in, then the lines draw)
    const g = (w: number) => smooth(seg(t, w - 0.04, w - 0.04 + CITY_PART));
    const reveal = t >= T.correct ? 1 : { ground: g(T.they3), family: g(T.name), kite: g(T.nest), heart: g(T.nest + (T.call - T.nest) * 0.5), home: g(T.call) };
    const glow = smooth(seg(t, T.correct, T.correct + 0.3)) * (sweeping ? lerp(1, 0.35, smooth(seg(t, T.never4, T.Lend[3]))) : 1);
    // the pen's path runs through the stars' FINAL places (they fly in, the pen must not jitter with them)
    C.update({ t, reveal: 1, glow, vis: 1 });
    const finalStars = C.stars();
    C.update({ t, reveal, glow, vis: sweeping ? lerp(1, 0.7, smooth(seg(t, T.never4, T.Lend[3]))) : 1 });
    if (!sweeping) {
      // the pen sweeps the stars left to right (screen right = r of the stage), as they light
      const Rn = new THREE.Vector3().crossVectors(NAME_F, V3(0, 1, 0)).normalize();
      const stars = finalStars.sort((a, b) => a.dot(Rn) - b.dot(Rn));
      const ordered = [from.clone(), ...stars];
      W.pen.setPoints(ordered);
      const d = smooth(seg(t, T.they3, T.call + CITY_PART));
      W.pen.update({ draw: d, tail: Math.max(0, d - 0.05), bright: 2.0 * (1 - seg(t, T.correct + 0.1, T.correct + 0.5)), width: 3.2, head: 1, color: penCol, fade: 0.5 });
    } else {
      // ...and never builds it: it turns to its own blue pattern instead
      const M = W.pattern;
      M.group.visible = true;
      const pat = P ? SN(GROWN_PATTERN_P) : ringsAt;
      M.place(pat, cam0[1].clone().sub(pat).normalize(), P ? 1.9 : 3.4);
      const marks = [T.build, T.it4, T.for4, T.you4];
      let r = 0;
      for (const m of marks) r += 0.25 * smooth(seg(t, m - 0.02, m + 0.34));
      M.update({ t, reveal: r, vis: 1, spin: (t - T.build) * 0.15 });
      W.steer.setPoints(arcPath(from, pat, { lift: V3(0, 1.0, 0) }));
      W.steer.update({ draw: smooth(seg(t, sp.t0, T.build + 0.05)), bright: 2.4, width: 5, head: 1, color: COMPASS_TINT.grown, fade: 0.04 });
    }
    const k = sweeping ? easeInOutCubic(seg(t, T.never4, T.Lend[3])) : 0;
    const pos = mix3(cam0[0], cam0[1], 0.5 * (sweeping ? 1 : e) + 0.5 * k);
    const c: Cam = { pos, tgt: mix3(cam0[2], cam0[3], k), fov: P ? 56 : 40, ap: 0.008 };
    c.focus = lerp(pos.distanceTo(V3(0, 0.5, 0)), pos.distanceTo(nestAt), 0.35);
    return c;
  }
  // the minds that draw: the hero, and in ch2 two more far off (small flock instruments)
  const minds: { from: THREE.Vector3; nest: LightNest; nestAt: THREE.Vector3; size: number; ringsAt: THREE.Vector3; delay: number }[] = [{ from, nest: W.nests[0], nestAt, size: NEST_SIZE, ringsAt, delay: 0 }];
  if (v === 1) {
    W.flock.group.visible = true;
    const more = P ? MORE_MINDS.port : MORE_MINDS.land;
    more.forEach((m, j) => {
      const at = SN(m.at);
      const ra = SN(m.rings);
      W.flock.set(j, { pos: at, scale: 0.7, yaw: Math.atan2(NAME_F.x, NAME_F.z) + (j ? 0.5 : -0.5), smart: 1, wantsAt: ra });
      minds.push({ from: at.clone().add(V3(0, 0.6, 0)), nest: W.nests[j + 1], nestAt: SN(m.nest), size: MORE_NEST_SIZE, ringsAt: ra, delay: (j + 1) * PEN_STAGGER });
    });
    for (let i = more.length; i < W.flock.n; i++) W.flock.set(i, { pos: O0, scale: 0, visible: false });
    W.flock.commit();
  }
  minds.forEach((m, j) => {
    const N = m.nest;
    N.group.visible = true;
    N.group.position.copy(m.nestAt);
    N.group.scale.setScalar(m.size);
    N.group.lookAt(cam0[0]);
    // the pen starts on the line's first word, so the drawing is under way by "name"
    const tn = T.they3 + PEN_LEAD + m.delay;
    const drawn = clamp01((t - tn) / (T.correct - tn)) * 11;
    const glowOn = smooth(seg(t, T.correct + m.delay * 0.5, T.correct + 0.25 + m.delay * 0.5));
    const flash = hit(t, T.correct + 0.05 + m.delay * 0.5, 0.3);
    const sweep = sweeping ? smooth(seg(t, T.never4 - 0.04 + j * 0.06, T.never4 + 0.9 + j * 0.06)) : 0;
    N.update({ t, drawn: t >= T.correct ? 11 : drawn, fill: glowOn, flash, sweep, sweepDir: V3(-1, 0.5, 0.1), k: j ? 0.9 * (1 - 0.6 * sweep) : 1 });
    const pen = W.pens[j];
    if (!sweeping) {
      const plan = penPlan(N, m.from, sp.t0 + m.delay, tn, T.correct);
      pen.setPoints(plan.pts);
      const d = penDraw(plan, t);
      pen.update({ draw: d, tail: Math.max(0, d - 0.1), bright: (j ? 1.4 : 1.8) * (1 - seg(t, T.correct + 0.15, T.correct + 0.5)), width: j ? 2.4 : 3.4, head: 1, fade: 0.1, color: penCol });
    } else {
      // the pen comes back across the nest, right to left, and flings the stones away
      const c = N.centreWorld();
      const R = m.size * 1.5;
      const toR = m.ringsAt.clone().sub(c).normalize();
      pen.setPoints([c.clone().addScaledVector(toR, R * 0.9).add(V3(0, -0.4, 0)), c.clone().add(V3(0.2 * R, -0.12, 0.1)), c.clone().add(V3(-0.7 * R, 0.25, 0)), c.clone().add(V3(-1.5 * R, 0.9, -0.4))]);
      const tt = T.never4 + j * 0.06;
      const d = smooth(seg(t, tt - 0.14, tt + 0.3));
      pen.update({ draw: d, tail: Math.max(0, d - 0.5), bright: 2.4 * (1 - seg(t, tt + 0.3, tt + 0.7)), width: j ? 5 : 7, head: 1, color: penCol });
      // then each builds its own structure, word by word
      const R2 = W.ringsAll[j];
      R2.group.visible = true;
      R2.group.position.copy(m.ringsAt);
      R2.group.scale.setScalar(RINGS_SIZE * (j ? 1.3 : 1));
      R2.group.lookAt(cam0[1]);
      const marks = [T.build, T.it4, T.for4, T.you4, T.Lend[3] + 0.1, T.Lend[3] + 0.3];
      let built = 0;
      for (let k = 0; k < marks.length; k++) built += smooth(seg(t, marks[k] - 0.02 + j * 0.05, marks[k] + 0.3 + j * 0.05));
      R2.update({ t, built, spin: (t - T.build) * 0.5 + j, k: j ? 0.85 : 1 });
    }
  });
  if (sweeping) {
    W.steer.setPoints(arcPath(from, ringsAt, { lift: V3(0, 1.0, 0) }));
    W.steer.update({ draw: smooth(seg(t, T.never4 + 0.15, T.build + 0.05)), bright: 2.0, width: 4.5, head: 1, color: COMPASS_TINT.alien, fade: 0.04 });
  }
  // camera: the instrument low in the foreground, the nest up in the sky; SWEEP eases a little right
  const k = sweeping ? easeInOutCubic(seg(t, T.never4, T.Lend[3])) : 0;
  const pos = mix3(cam0[0], cam0[1], 0.5 * (sweeping ? 1 : e) + 0.5 * k);
  const c: Cam = { pos, tgt: mix3(cam0[2], cam0[3], k), fov: P ? 56 : 40, ap: 0.008 };
  c.focus = lerp(pos.distanceTo(V3(0, 0.5, 0)), pos.distanceTo(nestAt), 0.35);
  if (v === 1) c.pos.add(shake(t, 0.003 * ctx.clock.audio.kickP(t), 4));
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
  const cam = st.cam.map(SA);
  // its own structure, where the other arrow lands
  const R2 = W.rings;
  R2.group.visible = true;
  R2.group.position.copy(other);
  R2.group.scale.setScalar(st.ringS);
  R2.group.lookAt(cam[0]);
  R2.update({ t, built: 5, spin: (t - T.build) * 0.5, k: 0.8 });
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
  for (const a of W.arrows) a.update({ draw: d, tail: 0, bright: 2.2, width: 6.5, head: 1.1, color: '#EEF2FF', fade: 0.03, taper: 0.15 });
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
  const near = (P ? ARROWS_NEAR.port : ARROWS_NEAR.land).map(SA);
  const kb = easeInOutCubic(seg(t, launch - ARROWS_PULL[0], launch + ARROWS_PULL[1]));
  const pos = mix3(near[0], mix3(cam[0], cam[1], e), kb);
  const tgt = mix3(near[1], cam[2], kb);
  const c: Cam = { pos, tgt, fov: P ? lerp(46, 58, kb) : lerp(34, 42, kb), ap: lerp(0.01, 0.006, kb) };
  c.focus = lerp(pos.distanceTo(V3(0, 0.6, 0)), pos.distanceTo(V3(0, 0.6, 0)), kb);
  if (v === 1) c.pos.add(shake(t, 0.003 * ctx.clock.audio.kickP(t), 5));
  return c;
}

/** ARROWS (ch3): YOUR NEST, the human constellation, and the grown mind's blue trail sweeping the whole sky round it */
function poseArrowsGrown(ctx: SectionCtx, W: World, T: ChorusTimes, t: number, e: number): Cam {
  const P = ctx.cin.portrait;
  const st = P ? ARROWS_STAGE.port : ARROWS_STAGE.land;
  const ca = P ? CITY_ARROWS.port : CITY_ARROWS.land;
  const face = Math.atan2(-ARROWS_F.x, -ARROWS_F.z);
  const G = W.grown;
  place(G, SA([PAIR_GAP * 0.9, 0, 0]), face - 0.3);
  const cam = st.cam.map(SA);
  const C = W.city;
  C.group.visible = true;
  const cc = SA(ca.city);
  C.place(cc, cam[1].clone().sub(cc).normalize(), ca.w);
  C.update({ t, reveal: 1, glow: 1 + 0.4 * hit(t, T.here6, 0.5), vis: 1 });
  W.star.mesh.userData.at = C.anchor('heart');
  // the sweep: up from the instrument, wide round the constellation's bounds, out across the whole sky
  const pts = ca.sweep.map(SA);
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
  c.focus = pos.distanceTo(V3(0, 0.6, 0));
  return c;
}

/** HERE: back to the birds' hill; a sky of other minds' trails, none near the tiny warm point */
function poseHere(ctx: SectionCtx, W: World, T: ChorusTimes, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const v = T.v;
  W.sky.mesh.visible = false;
  W.key.intensity = W.rim.intensity = W.warm.intensity = W.fill.intensity = 0;
  W.hill.group.visible = true;
  const home = V3(HOME.x, groundY(HOME.x, HOME.z), HOME.z);
  const k = easeInOutCubic(seg(t, sp.t0 + (v === 2 ? 0.9 : 0), sp.t0 + HERE_PULL + (v === 2 ? 0.9 : 0)));
  const H0 = P ? HERE_CAM.port : HERE_CAM.land;
  W.home.update({ t, count: 11, glow: 1, flash: 0.6 * hit(t, T.never8, 0.4) });
  W.him.pose({ t, pos: home.clone().add(V3(-0.32, 0, 0.1)), yaw: 0.5, action: 'lie', look: home.clone().add(V3(0, 4, -6)) });
  W.her.pose({ t, pos: home.clone().add(V3(0.3, 0, 0.16)), yaw: -0.4, action: 'lie', look: home.clone().add(V3(0, 4, -6)) });
  // the nest's warmth seen from far off: a tiny warm point on the crest (pulses on "Never")
  W.heads.mesh.visible = true;
  for (let i = 1; i < W.heads.n; i++) W.heads.hide(i);
  W.heads.set(0, home.clone().add(V3(0, 0.22, 0)), { size: lerp(10, 26, k) * (1 + 0.5 * hit(t, T.never8, 0.5)), color: new THREE.Color(CN.ember).multiplyScalar(lerp(0.25, 1.6, k)), spikes: 0.3 * k });
  W.heads.commit();
  // other minds' trails, high and far, crossing the sky we see, each on its own heading (ch2: many more)
  const n = v === 1 ? HERE_TRAILS[1] : v === 2 ? HERE_TRAILS[2] : HERE_TRAILS[0];
  const camEnd = H0[1].clone();
  camEnd.y = groundY(camEnd.x, camEnd.z) + HERE_CLEAR[1];
  const F0 = H0[3].clone().sub(camEnd).setY(0).normalize();
  const R0 = new THREE.Vector3().crossVectors(F0, V3(0, 1, 0)).normalize();
  for (let i = 0; i < n; i++) {
    const tr = W.skyTrails[i];
    const az = lerp(-0.62, 0.62, h1(i * 3.7 + 1)) * (P ? 0.6 : 1);
    const el = lerp(0.12, P ? 0.62 : 0.44, h1(i * 5.9 + 2));
    const D = 170 + 160 * h1(i * 8.3 + 3);
    const mid = camEnd.clone().addScaledVector(F0, D * Math.cos(el) * Math.cos(az)).addScaledVector(R0, D * Math.cos(el) * Math.sin(az)).add(V3(0, D * Math.sin(el), 0));
    const tilt = (h1(i * 2.9 + 4) - 0.5) * 0.9;
    const sgn = h1(i * 6.1 + 5) > 0.5 ? 1 : -1;
    const dir = R0.clone().multiplyScalar(Math.cos(tilt) * sgn).add(V3(0, Math.sin(tilt), 0)).addScaledVector(F0, (h1(i * 1.3) - 0.5) * 0.6).normalize();
    const L = 420;
    tr.setPoints(steerPath(mid.clone().addScaledVector(dir, -L / 2), dir, { length: L, straight: 0.97, seed: i }));
    // comets with fading tails, each crossing at its own pace
    const d = clamp01(0.35 + (t - sp.t0) * 0.09 + h1(i * 4.1) * 0.5);
    tr.update({ draw: d, tail: Math.max(0, d - 0.5), fade: 0.4, bright: 1.5, width: 3, head: 0.9, color: COMPASS_TINT.alien, defocus: 0, taper: 0.5 });
  }
  if (v === 2) {
    // ch3: the grown mind's trail crosses the whole sky, far above the hill; the birds' needle stays on their eleven
    W.steer.setPoints(SKY_SWEEP);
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
    const p0 = home.clone().add(mix3(H3[0], H3[0].clone().multiplyScalar(0.92), k0));
    const t0 = home.clone().add(H3[1]);
    // from the macro, crane up and back over the two of them, tilting to the sky the blue trail crosses
    const p1 = mix3(H0[0], H0[1], k);
    p1.y = groundY(p1.x, p1.z) + lerp(HERE3_CLEAR[0], HERE3_CLEAR[1], Math.sqrt(k));
    const kk = smooth(seg(t, sp.t0 + 0.6, sp.t0 + 1.6));
    const pos = mix3(p0, p1, kk);
    const tgt = mix3(t0, mix3(H0[2], H0[3], k).add(V3(0, HERE3_TILT * k, 0)), kk);
    return { pos, tgt, fov: P ? lerp(44, 54, kk) : lerp(34, 38, kk), ap: lerp(0.004, 0.002, k), focus: pos.distanceTo(mix3(t0, home, kk)) };
  }
  // from the two of them by their warm nest, up and back until the hill is a tiny warm point
  const pos = mix3(H0[0], H0[1], k);
  pos.y = groundY(pos.x, pos.z) + lerp(HERE_CLEAR[0], HERE_CLEAR[1], Math.sqrt(k));
  const tgt = mix3(H0[2], H0[3], k);
  return { pos, tgt, fov: P ? 54 : 38, ap: lerp(0.01, 0.002, k), focus: pos.distanceTo(home) };
}
