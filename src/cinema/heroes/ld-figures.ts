import * as THREE from 'three';
import { springStep } from '../kit/motion.ts';
import { LD } from '../songs/ladder/palette.ts';
import { NeonSign, neonFrame, ldSurface, strike, flicker, type GasName } from './ld-neon.ts';
import { SignMount, spin as mountSpin } from './ld-signs.ts';
import { drawPose, drawMotion, gaitSpec, GAIT, lookOf, nestLoops, contour, tidy, POSES, BODY, type Look, type MotionSpec, type PoseName, type Role, type PoseDrawing, type V2 } from './ld-figures-shape.ts';

export { POSES, type PoseName, type Role };

/**
 * THE CLIMBERS: No. 17 "Ladder in the Dark" (builder C owns it; A, B, D and E
 * build on it). Animated neon FIGURE SIGNS in climber white, the kind of sign
 * that waves or dives by switching tubes: faceless outline figures (a head,
 * the body's outline, inner lines where an arm crosses the chest), cut out of
 * dark sheet steel, lettered with a company's name on a plate, so they're anyone
 * and no one. Each pose is bent to fit the ladder it stands on: soles on top of
 * rung i's tube, fists closed round the rung at eye height, the sign's plane
 * just in front of the rungs (the rung runs behind the fist and is hidden by it).
 * A MOVE IS A RUN OF IN-BETWEENS (sweep 8): a step is a continuous gait, a new set
 * of tubes every film frame (`motion` below; drawn and bent on demand). It used to
 * be a one-frame switch between two poses, which read as a jerk and as a dancer.
 * Roles: climber (plain), boss (a tie and lapels; a round BADGE on a rotating
 * double-sided mount), leader (a sash and a medal; a pennant slot for D's
 * flags), scientist (a lab coat with a pocket of pens, round glasses).
 * Bubbles (thought and speech) are neon outlines with neon block lettering
 * fitted inside, a tail (or a trail of little circles) toward the speaker and
 * an optional arrow toward whoever "HIM" is.
 *
 * Pure functions of time. Pass sub.frameT as `ft` for anything that SWITCHES
 * (the pose, the rung, a strike, a flicker: a stutter keyed on sub.t blurs into
 * a dim average) and sub.t as `t` for motion (a badge's spin).
 *
 * The tubes are bent with A's neon kit (heroes/ld-neon.ts: white phosphor
 * glass with legs and electrodes going back toward the ladder); the badge turns
 * on D's rotating double-sided mount (heroes/ld-signs.ts › SignMount). Call
 * NIGHT.hook(ctx.group) once in your section's setup so the figures' light
 * reaches the steel, the rain and the haze.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Figure, Bubble, Badge, climbAt, stepDownAt, standOn, POSES } from '../../../heroes/ld-figures.ts';
 *
 *   // 1. A FIGURE (metres; the sign's origin is between the soles, x to the viewer's right, y up, z out of
 *   //    the sign's face toward the viewer)
 *   const f = new Figure({ role: 'climber' | 'boss' | 'leader' | 'scientist', name?: 'AI CORP.',
 *       height?: 1.8, ladder?: B's ladder (or spacing?: 2.0, rungRadius?: 0.016, width?: 1.4),
 *       poses?: PoseName[] (default: all), gas?: 'climber', tube?: 0.0085, seed?: 0, light?: 0 (point-light power),
 *       pointAngle?: 0.2 (rad above horizontal for pointL/R), plate?: !!name, mount?: 0.035 (legs back, m) });
 *   group.add(f.group);
 *   f.update(cin, sub.t, { ft: sub.frameT, pose: 'climbL', ladder, rung: 3,   // stand on rung 3 of B's ladder…
 *                 at?: { pos, quat },                                    // …or anywhere (a roof): the soles' centre
 *                 level?: 1, strikeAt?: tOn, master?: boomEnvelope (1 lit .. 0 black), flicker?: 0 (badness),
 *                 glass?: 0 (> 0: the other poses' tubes stay as unlit glass, like a real animated sign's other frames),
 *                 glassPoses?: ['climbL', 'climbR'] (only these show as glass),
 *                 motion?: climbAt(…).motion (a frame of a move; while it runs it wins over pose and rung) });
 *   POSES (L/R = the VIEWER's left/right): 'stand' (on a roof), 'stop' (halted on a rung, both fists on the rails at
 *     chest height), 'climbL'/'climbR' (the L/R hand up on the rung above, the other on its rail, the other knee up),
 *     'lookL'/'lookR' (halted, head turned: a profile), 'pointL'/'pointR' (one arm out pointing, head turned),
 *     'shrug' (palms up), 'downL'/'downR' (stepping down: crouched on the rails, one foot reaching below).
 *   f.slot(name, pose?) → THREE.Vector3 (world, after update): 'headTop' (bubble anchor), 'head', 'chest'
 *     (badge), 'plate', 'handL', 'handR', 'shoulderL', 'shoulderR' (pennant), 'medal', 'pelvis'
 *   f.H (height, m), f.pose (the pose on screen after update), f.rung
 *   f.spheres() → contact-QA spheres (fists and soles, world) for kit/contact.ts
 *
 *   // 2. CLIMBING ON WORD TIMES (pure: a pose and a rung for a frame time)
 *   climbAt(ft, steps: number[], { from: rung, first?: 'L', rest?: 'stop' }) → { pose, rung, k, motion? }
 *       before steps[0]: rest on `from`; the foot lands on rung from+k+1 at steps[k], the whole step running from
 *       STEP.plant of its length before the word to the rest after it (the length: STEP.dur, shorter if the next
 *       word comes sooner); between steps, 'stop'. Pass `motion` to Figure.update.
 *   stepDownAt(ft, steps: number[], { from: rung }) → { pose, rung, k, motion? }
 *       the same gait backwards, starting on the word (E's "Climb down.")
 *   poseAt(ft, [[t0, 'lookL'], [t1, 'lookR'], …], { first: 'stop', dur?: POSE_TURN }) → { pose, motion? }
 *       switches in place, each eased over dur s, ending on its word
 *   standOn(ladder, rung, H) → { pos, quat }   the sign origin that puts the soles on rung `rung`
 *
 *   // 3. BUBBLES (origin at the bubble's centre, face +z; metres)
 *   const b = new Bubble({ kind: 'thought' | 'speech', text: SHARED.boss.bubble, id: 'ladder/boss/bubble',
 *       w?: 2.2, h?: 1.1, gas?: 'climber', textGas?: gas, tail?: [x, y] (the tip, bubble-local m: toward the
 *       speaker's head), arrow?: [x, y] (an arrow from the bubble's edge, this long and this way), seed? });
 *   b.update(cin, sub.frameT, { pos?, quat?, level?, textLevel?, strikeAt?, arrowLevel?, arrowStrike?, master?,
 *                 glass? (show the unlit sign as glass; default: hidden while its level is 0) });   b.group, b.w, b.h, b.overflow
 *
 *   // 4. THE BADGE (a round sign on a rotating double-sided mount; origin at the disc's centre, spins about y)
 *   const g = new Badge({ front: { big: '80%', small: 'SURE I CAN TAME IT' }, back: { big: '1 IN 5', small: '…' },
 *       radius?: 0.45, frontGas?: 'gold', backGas?: 'danger', id, env?: cin.envMap });
 *   g.update(cin, sub.t, { ft: sub.frameT, front?: 0..1, back?: 0..1, frontStrike?: t0, backStrike?: t0,
 *                 spin?: { t0, dur } (half a turn on D's mount, overshoot and settle), master? });
 *   g.group (origin at the disc's centre), g.pivot (the turning part), g.showing(t, spin) → 'front' | 'back'
 *
 *   strike(ft, t0, seed) and flicker(ft, seed, badness) are re-exported (the neon kit's).
 */

export { strike, flicker };

// ---------------------------------------------------------------- the ladder we stand on (B's ld-ladder)
export interface LadderLike {
  rungFrame(i: number): { pos: THREE.Vector3; quat: THREE.Quaternion };
  spacing?: number;
  width?: number;
  rungRadius?: number;
}

/**
 * A figure on a ladder is a bit over life size, 1.92 m (`height`), so that the 1 m rung pitch is a person's high step
 * (foot at the hip, hands on the rung two up, beside the crown of his head). At 1.8 m the next rung was at his waist and the one
 * after over his head: nothing to hold but the rails, 1.4 m apart, in a T-pose.
 */
const CLIMB_H = 1.92;
const DEF = { height: 1.8, spacing: 2.0, width: 1.4, rungRadius: 0.016, tube: 0.0085, clear: 0.035 };

/** the sign origin (between the soles, on top of rung `rung`'s tube, just in front of it) and its orientation */
export function standOn(ladder: LadderLike, rung: number, tube = DEF.tube): { pos: THREE.Vector3; quat: THREE.Quaternion } {
  const f = ladder.rungFrame(rung);
  const rr = ladder.rungRadius ?? DEF.rungRadius;
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(f.quat);
  const out = new THREE.Vector3(0, 0, 1).applyQuaternion(f.quat);
  const pos = f.pos.clone().addScaledVector(up, rr).addScaledVector(out, rr + tube + DEF.clear);
  return { pos, quat: f.quat.clone() };
}

// ---------------------------------------------------------------- schedules
/**
 * THE STEP: how long a rung takes a person (s) and where the foot lands in it; a word lands on the foot. At dur 1.5 the
 * second hand closes on the next rung 0.85 s after the foot, on the sung echo: "Climb" (the foot) "(climb)" (the hand).
 */
export const STEP = { dur: 1.5, min: 0.3, fill: 0.96, plant: GAIT.plant };
/** a switch in place (a head turn, a shrug), s */
export const POSE_TURN = 0.26;

export interface FigureMotion extends MotionSpec {
  /** the rung the move's frame is drawn from */
  base: number;
}

const stepLen = (steps: number[], k: number) => {
  const prev = k > 0 ? steps[k] - steps[k - 1] : Infinity;
  const next = k < steps.length - 1 ? steps[k + 1] - steps[k] : Infinity;
  return Math.max(STEP.min, Math.min(STEP.dur, prev * STEP.fill, next * STEP.fill));
};

export function climbAt(ft: number, stepTimes: number[], o: { from: number; first?: 'L' | 'R'; rest?: PoseName; settle?: number }): { pose: PoseName; rung: number; k: number; motion?: FigureMotion } {
  let k = -1;
  for (let i = 0; i < stepTimes.length; i++) if (ft >= stepTimes[i]) k = i;
  const rest = o.rest ?? 'stop';
  const firstL = (o.first ?? 'L') === 'L';
  const leadOf = (i: number): 0 | 1 => ((i % 2 === 0) === firstL ? 0 : 1);
  const pose: PoseName = k < 0 ? rest : 'stop';
  const rung = o.from + k + 1;
  // the step that's running: this word's (after its foot landed) or the next one's (before it lands)
  for (const i of [k, k + 1]) {
    if (i < 0 || i >= stepTimes.length) continue;
    const D = stepLen(stepTimes, i);
    const u = (ft - (stepTimes[i] - STEP.plant * D)) / D;
    if (u > 0 && u < 1) return { pose: i === 0 ? rest : 'stop', rung, k, motion: { base: o.from + i, rise: 1, from: i === 0 ? rest : 'stop', to: 'stop', lead: leadOf(i), u: Math.round(u * 96) / 96 } };
  }
  return { pose, rung, k };
}

export function stepDownAt(ft: number, stepTimes: number[], o: { from: number; dwell?: number; first?: 'L' | 'R' }): { pose: PoseName; rung: number; k: number; motion?: FigureMotion } {
  let k = -1;
  for (let i = 0; i < stepTimes.length; i++) if (ft >= stepTimes[i]) k = i;
  if (k < 0) return { pose: 'stop', rung: o.from, k };
  const firstL = (o.first ?? 'L') === 'L';
  const D = stepLen(stepTimes, k);
  const u = (ft - stepTimes[k]) / D;
  if (u < 1) return { pose: 'stop', rung: o.from - k, k, motion: { base: o.from - k - 1, rise: -1, from: 'stop', to: 'stop', lead: (k % 2 === 0) === firstL ? 0 : 1, u: Math.round(u * 96) / 96 } };
  return { pose: 'stop', rung: o.from - k - 1, k };
}

/** pose switches on word times, in place: each eases over `dur` and arrives on its word */
export function poseAt(ft: number, keys: [number, PoseName][], o: { first?: PoseName; dur?: number; rung?: number } = {}): { pose: PoseName; motion?: FigureMotion } {
  const dur = o.dur ?? POSE_TURN;
  let from: PoseName = o.first ?? 'stop';
  for (const [t, p] of keys) {
    if (ft >= t) {
      from = p;
      continue;
    }
    if (ft > t - dur && p !== from) return { pose: from, motion: { base: o.rung ?? 0, rise: 0, from, to: p, lead: 0, u: Math.round(((ft - (t - dur)) / dur) * 96) / 96 } };
    break;
  }
  return { pose: from };
}

export { gaitSpec, GAIT };

// ---------------------------------------------------------------- FIGURE
export interface FigureOpts {
  role?: Role;
  name?: string;
  height?: number;
  ladder?: LadderLike;
  spacing?: number;
  rungRadius?: number;
  width?: number;
  poses?: PoseName[];
  gas?: GasName;
  tube?: number;
  seed?: number;
  light?: number;
  pointAngle?: number;
  plate?: boolean;
  mount?: number;
}

export interface FigureUpdate {
  ft?: number;
  pose?: PoseName;
  ladder?: LadderLike;
  rung?: number;
  at?: { pos: THREE.Vector3Like; quat?: THREE.Quaternion };
  level?: number;
  strikeAt?: number;
  master?: number;
  flicker?: number;
  glass?: number;
  /** only these poses show as unlit glass (default: every built pose when glass > 0), e.g. ['climbL', 'climbR'] */
  glassPoses?: PoseName[];
  /** an eased switch (round 3): the pose being left still glows at level × (1 − k) while `pose` strikes at level × k,
   *  k going 0 → 1 over a couple of frames, so a fast run of switches reads as quick in-betweens, not snaps */
  fade?: { from: PoseName; k: number };
  /** a frame of a move (climbAt, stepDownAt, poseAt); wins over pose and rung while it runs */
  motion?: FigureMotion;
}

interface BuiltPose {
  sign: NeonSign;
  draw: PoseDrawing;
  ids: number[];
}

type CinLike = { pxH: number };

export class Figure {
  readonly group = new THREE.Group();
  readonly H: number;
  readonly role: Role;
  readonly seed: number;
  readonly look: Look;
  /** the poses bent so far, each on first use: a pose's tubes are megabytes of vertex arrays and most figures show one or
   *  two of them (the rest of a move is in-betweens), and with every pose of every figure of every section bent at load
   *  a long sequential run ran the page out of array-buffer memory (sweep 8: RangeError in the forest's in-betweens) */
  private built = new Map<PoseName, BuiltPose>();
  /** the poses this figure may show */
  private names: Set<PoseName>;
  /** the in-between on screen now (a frame's tubes are only needed for that frame, and are freed with the next one or
   *  when the move ends) */
  private tween = new Map<string, BuiltPose>();
  private cur: BuiltPose | null = null;
  private units: { s: number; rr: number; w: number };
  private panel: THREE.Material;
  pose: PoseName = 'stop';
  rung = 0;

  constructor(readonly o: FigureOpts = {}) {
    this.H = o.height ?? (o.ladder ? CLIMB_H : DEF.height);
    this.role = o.role ?? 'climber';
    this.seed = o.seed ?? 0;
    this.look = lookOf(this.role, this.seed);
    const H = this.H;
    const spacing = o.ladder?.spacing ?? o.spacing ?? DEF.spacing;
    const rr = o.ladder?.rungRadius ?? o.rungRadius ?? DEF.rungRadius;
    const width = o.ladder?.width ?? o.width ?? DEF.width;
    this.units = { s: spacing / H, rr: rr / H, w: width / 2 / H };
    this.panel = ldSurface({ color: '#0d0d11', rough: 0.5, f0: 0.04, wet: 0.25 });
    this.names = new Set(o.poses ?? POSES);
    // one pose now: the plate's lettering is fitted (and reported to qa-fit) when it's bent
    this.bent(this.names.has('stop') ? 'stop' : [...this.names][0]);
  }

  private drawOf(name: PoseName): PoseDrawing {
    return drawPose(name, this.role, this.units, { pointAngle: this.o.pointAngle, plate: this.o.plate ?? !!this.o.name, look: this.look });
  }

  /** a pose's tubes, bent on first use */
  private bent(name: PoseName): BuiltPose {
    let b = this.built.get(name);
    if (!b) {
      b = this.bend(this.drawOf(name));
      this.built.set(name, b);
    }
    return b;
  }

  /** a drawing → tubes, plate lettering, the figure's light and its sheet-steel cut-out */
  private bend(draw: PoseDrawing, transient = false): BuiltPose {
    const o = this.o;
    const H = this.H;
    const gas = o.gas ?? 'climber';
    const tube = o.tube ?? DEF.tube;
    const mount = o.mount ?? 0.035;
    // the sign's plane is z = 0; its legs go back `mount` toward the ladder
    const frame = neonFrame({ x: 0, y: 0, z: -mount });
    // (an in-between lives a frame or two: its vertex arrays come from ld-neon's pool and go back to it, MEM)
    const sign = new NeonSign({ minPx: 1.2, transient });
    const ids: number[] = [];
    draw.strokes.forEach((st, k) => {
      const r = st.kind === 'outline' || st.kind === 'head' ? tube : tube * 0.75;
      ids.push(sign.tube2(frame, st.pts.map(([x, y]) => [x * H, y * H] as [number, number]), { gas, radius: r, mount, standoffs: 0.6, seed: this.seed * 101 + k, bend: r * 1.5 }));
    });
    if (o.name && draw.slots.plate) {
      const [pw, ph] = draw.slots.plateSize ?? [0.17, 0.064];
      const c = draw.slots.plate;
      const T = sign.text(o.name, {
        id: `ladder/figures/plate/${o.name}`,
        frame: neonFrame({ x: c[0] * H, y: c[1] * H, z: -mount }),
        box: { w: pw * H * 0.92, h: ph * H * 0.86 },
        maxLines: 1,
        gas,
        mount,
        radius: Math.max(0.0035, tube * 0.42),
        padding: 0.006,
      });
      ids.push(...T.tubes);
    }
    // the light the figure throws (a line from its feet to its head), for the steel, the rain and the haze
    if ((o.light ?? 1) > 0) sign.light(ids, { p0: { x: 0, y: H * 0.15, z: 0.05 }, p1: { x: 0, y: H * 0.85, z: 0.05 }, power: (o.light ?? 1) * 1.2 });
    // the cut-out is the sheet behind his tubes: they light it (ld-neon POOL)
    const nests = nestLoops(draw.fill);
    const scaled = (l: [number, number][]) => l.map(([x, y]) => [x * H, y * H] as [number, number]);
    sign.backing({ frame, loops: nests.map((n) => ({ outer: scaled(n.outer), holes: n.holes.map(scaled) })) });
    sign.build();
    sign.group.visible = false;
    // the cut-out: painted sheet steel in the figure's shape, standing just off the ladder. It hides what's behind him
    // (a rung runs behind his fist, not through it; the cage's far hoops don't cross his back) and catches his light
    const geos: THREE.BufferGeometry[] = [];
    for (const n of nests) {
      const sh = new THREE.Shape(n.outer.map(([x, y]) => new THREE.Vector2(x * H, y * H)));
      for (const hole of n.holes) sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x * H, y * H))));
      geos.push(new THREE.ShapeGeometry(sh, 1));
    }
    for (const g of geos) {
      const m = new THREE.Mesh(g, this.panel);
      m.position.z = -mount;
      m.name = 'figure-cutout';
      sign.group.add(m);
    }
    this.group.add(sign.group);
    return { sign, draw, ids };
  }

  private inBetween(m: FigureMotion): BuiltPose {
    const key = `${m.rise}|${m.from}|${m.to}|${m.lead}|${m.u.toFixed(3)}`;
    const hit = this.tween.get(key);
    if (hit) return hit;
    const draw = drawMotion(m, this.role, this.units, { pointAngle: this.o.pointAngle, plate: this.o.plate ?? !!this.o.name, look: this.look });
    this.dropTweens();
    const b = this.bend(draw, true);
    this.tween.set(key, b);
    return b;
  }

  private dropTweens() {
    for (const b of this.tween.values()) this.discard(b);
    this.tween.clear();
  }

  /** a frame's in-between is done with: out of the scene, its cut-outs freed, and the sign frees its own tubes,
   *  state texture and materials and hands its vertex arrays back for the next in-between (ld-neon MEM) */
  private discard(b: BuiltPose) {
    this.group.remove(b.sign.group);
    b.sign.group.traverse((c) => {
      if (c.name === 'figure-cutout') (c as THREE.Mesh).geometry.dispose();
    });
    b.sign.dispose();
  }

  private place(u: FigureUpdate) {
    if (u.ladder) {
      // A move stands on its lower rung (`base`), and drawMotion lifts him through it. At a move's ends (u 0 or 1)
      // nothing lifts him, so he stands on the rung the move is leaving or reaching: on `base` alone he'd drop a rung
      // for that frame (the crew's descent at 191.667-191.8).
      const m = u.motion;
      const rung = !m ? (u.rung ?? 0) : m.u > 0 && m.u < 1 ? m.base : m.base + (m.rise > 0 ? m.u : m.rise < 0 ? 1 - m.u : 0);
      const f = standOn(u.ladder, rung, this.o.tube ?? DEF.tube);
      this.group.position.copy(f.pos);
      this.group.quaternion.copy(f.quat);
    } else if (u.at) {
      this.group.position.set(u.at.pos.x, u.at.pos.y, u.at.pos.z);
      if (u.at.quat) this.group.quaternion.copy(u.at.quat);
    }
  }

  update(cin: CinLike, t: number, u: FigureUpdate = {}) {
    const ft = u.ft ?? t;
    const pose = u.pose && this.names.has(u.pose) ? u.pose : this.names.has('stop') ? 'stop' : [...this.names][0];
    this.pose = pose;
    this.rung = u.rung ?? this.rung;
    this.place(u);
    let lv = u.level ?? 1;
    if (u.strikeAt !== undefined) lv *= strike(ft, u.strikeAt, this.seed + 1);
    if (u.flicker) lv *= flicker(ft, this.seed + 7, u.flicker);
    const master = u.master ?? 1;
    const glass = u.glass ?? 0;
    const fade = u.fade && u.fade.k < 1 && u.fade.from !== pose && this.names.has(u.fade.from) ? u.fade : null;
    const mover = u.motion && u.motion.u > 0 && u.motion.u < 1 ? this.inBetween(u.motion) : null;
    if (!mover) this.dropTweens();
    const main = mover ?? this.bent(pose);
    this.cur = main;
    if (fade) this.bent(fade.from);
    if (glass > 0) for (const name of u.glassPoses ?? this.names) if (this.names.has(name)) this.bent(name);
    if (mover) {
      mover.sign.group.visible = true;
      mover.sign.set(mover.ids, lv);
      mover.sign.update(cin, { master });
    }
    for (const [name, b] of this.built) {
      const on = !mover && name === pose;
      const out = !mover && fade !== null && name === fade.from;
      b.sign.group.visible = on || out || (glass > 0 && (!u.glassPoses || u.glassPoses.includes(name)));
      b.sign.set(b.ids, on ? lv * (fade ? Math.max(0, fade.k) : 1) : out ? lv * (1 - Math.max(0, fade!.k)) : 0);
      b.sign.update(cin, { master });
    }
  }

  /** a named point of what's on screen now (or a given pose), in world space (call after update) */
  slot(name: string, pose?: PoseName): THREE.Vector3 {
    const d = pose && this.names.has(pose) ? this.drawOf(pose) : (this.cur?.draw ?? [...this.built.values()][0].draw);
    const p = d.slots[name] ?? d.slots.chest;
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(p[0] * this.H, p[1] * this.H, 0).applyMatrix4(this.group.matrixWorld);
  }

  /** contact-QA spheres: the fists and the soles (world) */
  spheres(): { c: THREE.Vector3; r: number; part: string }[] {
    const d = this.cur?.draw ?? this.bent(this.pose).draw;
    const k = d.skel;
    this.group.updateMatrixWorld(true);
    const w = (p: V2) => new THREE.Vector3(p[0] * this.H, p[1] * this.H, 0).applyMatrix4(this.group.matrixWorld);
    const r = this.o.tube ?? DEF.tube;
    return [
      { c: w(k.hand[0]), r, part: 'fist.L' },
      { c: w(k.hand[1]), r, part: 'fist.R' },
      { c: w([k.ankle[0][0], 0]), r, part: 'sole.L' },
      { c: w([k.ankle[1][0], 0]), r, part: 'sole.R' },
    ];
  }
}

// ---------------------------------------------------------------- BUBBLE
export interface BubbleOpts {
  kind: 'thought' | 'speech';
  text: string;
  id: string;
  w?: number;
  h?: number;
  gas?: GasName;
  textGas?: GasName;
  tail?: [number, number];
  arrow?: [number, number];
  seed?: number;
  tube?: number;
  mount?: number;
  /** a painted steel backer behind the outline (m of depth; 0 = open-face tubes) */
  backer?: number;
}

/** how far a bubble's rods go back toward the tower (m) */
const BUBBLE_ROD = 1.6;

export class Bubble {
  readonly group = new THREE.Group();
  readonly sign = new NeonSign({ minPx: 1.2 });
  readonly w: number;
  readonly h: number;
  readonly overflow: boolean;
  private ids: number[] = [];
  private textIds: number[] = [];
  private arrowIds: number[] = [];
  constructor(readonly o: BubbleOpts) {
    const w = (this.w = o.w ?? 2.2);
    const h = (this.h = o.h ?? 1.1);
    const gas = o.gas ?? 'climber';
    const tube = o.tube ?? 0.009;
    const mount = o.mount ?? 0.04;
    const frame = neonFrame({ x: 0, y: 0, z: -mount });
    const S = w; // shapes are drawn in units of the bubble's width
    const a = 0.5;
    const b = (h / w) * 0.5;
    let shape: (x: number, y: number) => number;
    const trail: V2[] = [];
    let box: { w: number; h: number };
    if (o.kind === 'thought') {
      // a cloud: bumps round an ellipse
      const n = 11;
      const ai = a * 0.82;
      const bi = b * 0.74;
      const rb = Math.min(a, b) * 0.36;
      const bumps: V2[] = [];
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + 0.2;
        bumps.push([ai * Math.cos(th), bi * Math.sin(th)]);
      }
      shape = (x, y) => {
        let d = Math.hypot(x / ai, y / bi) - 1;
        d *= Math.min(ai, bi);
        for (const [bx, by] of bumps) d = Math.min(d, Math.hypot(x - bx, y - by) - rb);
        return d;
      };
      box = { w: ai * 1.32 * S, h: bi * 1.3 * S };
      // the trail of little circles toward the thinker
      if (o.tail) {
        const tip: V2 = [o.tail[0] / S, o.tail[1] / S];
        const dir = Math.atan2(tip[1], tip[0]);
        const edge: V2 = [(ai + rb * 0.8) * Math.cos(dir), (bi + rb * 0.8) * Math.sin(dir)];
        for (let i = 0; i < 3; i++) {
          const k = 0.12 + i * 0.36;
          trail.push([edge[0] + (tip[0] - edge[0]) * k, edge[1] + (tip[1] - edge[1]) * k]);
        }
      }
    } else {
      const r = b * 0.45;
      const rect = (x: number, y: number) => {
        const qx = Math.abs(x) - a + r;
        const qy = Math.abs(y) - b + r;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      };
      shape = rect;
      if (o.tail) {
        const tip: V2 = [o.tail[0] / S, o.tail[1] / S];
        const bx = Math.max(-a * 0.6, Math.min(a * 0.6, tip[0] * 0.4));
        const base1: V2 = [bx - 0.06, -b + 0.02];
        const base2: V2 = [bx + 0.06, -b + 0.02];
        const tri = (x: number, y: number) => {
          // a wedge from the base to the tip
          const pts = [base1, tip, base2];
          let d = Infinity;
          let inside = true;
          for (let i = 0; i < 3; i++) {
            const p = pts[i];
            const q = pts[(i + 1) % 3];
            const ex = q[0] - p[0];
            const ey = q[1] - p[1];
            const wx = x - p[0];
            const wy = y - p[1];
            const kk = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
            d = Math.min(d, Math.hypot(wx - ex * kk, wy - ey * kk));
            if (ex * wy - ey * wx > 0) inside = false;
          }
          return inside ? -d : d;
        };
        shape = (x, y) => {
          const d1 = rect(x, y);
          const d2 = tri(x, y) - 0.004;
          const k = 0.03;
          const hh = Math.max(k - Math.abs(d1 - d2), 0) / k;
          return Math.min(d1, d2) - hh * hh * k * 0.25;
        };
      }
      box = { w: (2 * a - 2 * r * 0.6) * S, h: 2 * b * 0.78 * S };
    }
    const ext = Math.max(a, b) + 0.6;
    const bounds = { x0: -ext, y0: -ext, x1: ext, y1: ext };
    const outline = tidy(contour(shape, bounds, 0.0025), () => false, { openAt: [0, -b * 1.2], step: 0.006, minLen: 0.02, openGap: 0.018 });
    const seed = (o.seed ?? 0) * 37;
    for (const p of outline) this.ids.push(this.sign.tube2(frame, p.map(([x, y]) => [x * S, y * S] as [number, number]), { gas, radius: tube, mount, seed: seed + this.ids.length, bend: tube * 1.5 }));
    trail.forEach((c, i) => {
      const r = 0.05 - i * 0.015;
      const ring = tidy(contour((x, y) => Math.hypot(x - c[0], y - c[1]) - r, { x0: c[0] - r - 0.02, y0: c[1] - r - 0.02, x1: c[0] + r + 0.02, y1: c[1] + r + 0.02 }, 0.0015), () => false, { step: 0.004, minLen: 0.005, openGap: 0.012 });
      for (const p of ring) this.ids.push(this.sign.tube2(frame, p.map(([x, y]) => [x * S, y * S] as [number, number]), { gas, radius: tube * 0.85, mount, seed: seed + this.ids.length, bend: tube }));
    });
    if (o.arrow) {
      // an arrow sign from the bubble's edge, pointing at whoever "him" is
      const dir = new THREE.Vector2(o.arrow[0], o.arrow[1]);
      const L = dir.length();
      dir.normalize();
      const side = Math.abs(dir.x) > 0.5;
      const start: V2 = side ? [(o.kind === 'thought' ? a * 0.98 : a) * S * Math.sign(dir.x) + dir.x * 0.08, dir.y * b * S] : [dir.x * a * S, (b * S + 0.08) * Math.sign(dir.y || 1)];
      const end: V2 = [start[0] + dir.x * L, start[1] + dir.y * L];
      const hl = Math.min(0.22, L * 0.4);
      const back = new THREE.Vector2(-dir.x, -dir.y);
      const h1 = back.clone().rotateAround(new THREE.Vector2(), 0.55).multiplyScalar(hl);
      const h2 = back.clone().rotateAround(new THREE.Vector2(), -0.55).multiplyScalar(hl);
      // one bent tube: up one barb, along the shaft, down the other (the bender's way)
      this.arrowIds.push(this.sign.tube2(frame, [start, end], { gas, radius: tube, mount, seed: seed + 91 }));
      this.arrowIds.push(this.sign.tube2(frame, [[end[0] + h1.x, end[1] + h1.y], end, [end[0] + h2.x, end[1] + h2.y]], { gas, radius: tube, mount, seed: seed + 92 }));
    }
    if (o.backer) this.sign.backer({ frame, w: w * 0.98, h: h * 0.98, depth: o.backer });
    const T = this.sign.text(o.text, { id: o.id, frame, box, gas: o.textGas ?? gas, mount, maxCap: box.h * 0.4, padding: box.h * 0.04 });
    this.overflow = T.overflow;
    this.textIds = T.tubes;
    this.sign.light(this.ids, { p0: { x: -w * 0.35, y: 0, z: 0.05 }, p1: { x: w * 0.35, y: 0, z: 0.05 }, power: 1.0 });
    this.sign.build();
    this.group.add(this.sign.group);
    // the bubble is a real sign (sweep 8): its shape cut out of dark sheet steel behind the tubes, so the lattice behind it
    // doesn't cross its words, on two rods going back to the tower
    const steel = ldSurface({ color: '#101014', rough: 0.85, f0: 0.02 }); // matte: a wet panel took a highlight band across the words
    const raw = contour(shape, bounds, 0.004).filter((p) => p.length > 3);
    for (const n of nestLoops(raw.map((p) => p.slice(0, -1)))) {
      const sh = new THREE.Shape(n.outer.map(([x, y]) => new THREE.Vector2(x * S, y * S)));
      for (const hole of n.holes) sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x * S, y * S))));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 1), steel);
      m.position.z = -mount;
      this.group.add(m);
    }
    for (const sx of [-0.28, 0.28]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, BUBBLE_ROD, 8).rotateX(Math.PI / 2), steel);
      rod.position.set(sx * w, 0, -mount - BUBBLE_ROD / 2);
      this.group.add(rod);
    }
  }
  update(cin: CinLike, ft: number, u: { pos?: THREE.Vector3Like; quat?: THREE.Quaternion; level?: number; strikeAt?: number; master?: number; textLevel?: number; arrowLevel?: number; arrowStrike?: number; glass?: boolean } = {}) {
    if (u.pos) this.group.position.set(u.pos.x, u.pos.y, u.pos.z);
    if (u.quat) this.group.quaternion.copy(u.quat);
    let lv = u.level ?? 1;
    if (u.strikeAt !== undefined) lv *= strike(ft, u.strikeAt, (this.o.seed ?? 0) + 3);
    let av = lv * (u.arrowLevel ?? 1);
    if (u.arrowStrike !== undefined) av *= strike(ft, u.arrowStrike, (this.o.seed ?? 0) + 5);
    this.group.visible = lv > 0 || !!u.glass;
    this.sign.set(this.ids, lv);
    this.sign.set(this.textIds, lv * (u.textLevel ?? 1));
    this.sign.set(this.arrowIds, av);
    this.sign.update(cin, { master: u.master ?? 1 });
  }
}

// ---------------------------------------------------------------- BADGE
export interface BadgeFace {
  big: string;
  small?: string;
}
export interface BadgeOpts {
  front: BadgeFace;
  back: BadgeFace;
  id: string;
  radius?: number;
  frontGas?: GasName;
  backGas?: GasName;
  env?: THREE.Texture;
  tube?: number;
}

export class Badge {
  /** placed by the caller: the disc's centre */
  readonly group = new THREE.Group();
  /** D's rotating double-sided mount (spindle foot at y = −h/2) */
  readonly mount: SignMount;
  readonly R: number;
  private faces: { sign: NeonSign; ring: number[]; text: number[] }[] = [];
  constructor(readonly o: BadgeOpts) {
    const R = (this.R = o.radius ?? 0.45);
    const tube = o.tube ?? 0.008;
    const h = R * 2.3;
    this.mount = new SignMount({ height: h, width: R * 2, env: o.env });
    this.mount.group.position.y = -h / 2;
    this.group.add(this.mount.group);
    // the disc: painted steel, black, a little gloss, a rolled rim
    const steel = ldSurface({ color: '#0b0c0f', rough: 0.42, metal: 0.4, wet: 0.35 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.03, 72).rotateX(Math.PI / 2), steel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 96), steel);
    const front = new THREE.Group();
    const back = new THREE.Group();
    front.position.y = back.position.y = h / 2;
    front.add(disc, rim);
    const sides: [BadgeFace, GasName, THREE.Group][] = [
      [o.front, o.frontGas ?? 'gold', front],
      [o.back, o.backGas ?? 'danger', back],
    ];
    sides.forEach(([face, gas, holder], si) => {
      const sign = new NeonSign({ minPx: 1.2 });
      const mount = 0.02;
      const frame = neonFrame({ x: 0, y: 0, z: 0.015 });
      const ring: number[] = [];
      for (const rr of [R * 0.9, R * 0.8]) {
        const pts: [number, number][] = [];
        const n = 96;
        const gap = 0.03 / rr;
        for (let i = 0; i <= n; i++) {
          const th = -Math.PI / 2 + gap + (i / n) * (Math.PI * 2 - 2 * gap);
          pts.push([rr * Math.cos(th), rr * Math.sin(th)]);
        }
        ring.push(sign.tube2(frame, pts, { gas, radius: tube * (rr > R * 0.85 ? 1 : 0.7), mount, seed: si * 50 + ring.length }));
      }
      const text: number[] = [];
      const inner = R * 0.74;
      const big = sign.text(face.big, {
        id: `${o.id}/${si ? 'back' : 'front'}/big`,
        frame: neonFrame({ x: 0, y: face.small ? inner * 0.36 : 0, z: 0.015 }),
        box: { w: inner * 1.6, h: inner * (face.small ? 0.66 : 0.9) },
        maxLines: 1,
        gas,
        mount,
        padding: 0.01,
        radius: Math.max(0.004, inner * 0.022),
        haloW: 0.7,
      });
      text.push(...big.tubes);
      if (face.small) {
        const sm = sign.text(face.small, {
          id: `${o.id}/${si ? 'back' : 'front'}/small`,
          frame: neonFrame({ x: 0, y: -inner * 0.38, z: 0.015 }),
          box: { w: inner * 1.5, h: inner * 0.7 },
          maxLines: 2,
          gas,
          mount,
          padding: 0.008,
          radius: 0.004,
          haloW: 0.55,
          gain: 0.85,
        });
        text.push(...sm.tubes);
      }
      sign.light([...ring, ...text], { p0: { x: -R * 0.5, y: 0, z: 0.1 }, p1: { x: R * 0.5, y: 0, z: 0.1 }, power: 1.4 });
      sign.build();
      holder.add(sign.group);
      this.faces.push({ sign, ring, text });
    });
    this.mount.setFaces(front, back);
  }
  /** the turning part */
  get pivot() {
    return this.mount.rotor;
  }
  private spins(spin?: { t0: number; dur: number }) {
    return spin ? [mountSpin(spin.t0, spin.dur, 0.5, 0.12)] : [];
  }
  showing(t: number, spin?: { t0: number; dur: number }): 'front' | 'back' {
    return this.mount.faceShowing(t, this.spins(spin));
  }
  update(cin: CinLike, t: number, u: { ft?: number; front?: number; back?: number; frontStrike?: number; backStrike?: number; spin?: { t0: number; dur: number }; master?: number } = {}) {
    const ft = u.ft ?? t;
    this.mount.update(t, this.spins(u.spin));
    const lv = [u.front ?? 1, u.back ?? 1];
    if (u.frontStrike !== undefined) lv[0] *= strike(ft, u.frontStrike, 11);
    if (u.backStrike !== undefined) lv[1] *= strike(ft, u.backStrike, 13);
    this.faces.forEach((f, i) => {
      f.sign.set([...f.ring, ...f.text], lv[i]);
      f.sign.update(cin, { master: u.master ?? 1 });
    });
  }
}

export { BODY };
