import * as THREE from 'three';
import { springStep } from '../kit/motion.ts';
import { LD } from '../songs/ladder/palette.ts';
import { NeonSign, glyphLayout, strike, flicker, type Gas } from './ld-figures-neon.ts';
import { drawPose, contour, tidy, POSES, BODY, type PoseName, type Role, type PoseDrawing, type V2 } from './ld-figures-shape.ts';

export { POSES, type PoseName, type Role };

/**
 * THE CLIMBERS: No. 17 "Ladder in the Dark" (builder C owns it; A, B, D and E
 * build on it). Animated neon FIGURE SIGNS in climber white, the kind of sign
 * that waves or dives by switching tubes: faceless outline figures (a head
 * circle, the body's outline, inner lines where an arm crosses the chest),
 * lettered with a company's name on a chest plate, so they're anyone and no one.
 * A pose is a whole set of tubes; changing pose switches one set off and the
 * next on, with no in-between frames, exactly like a real animated sign. Each
 * pose is bent to fit the ladder it stands on: soles on top of rung i's tube,
 * fists closed round rung i+1 (or a rail), the sign's plane just in front of
 * the rungs (hands in front of the rung, never through it).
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
 * The tubes are bent by heroes/ld-figures-neon.ts, a LOCAL STAND-IN for builder
 * A's neon kit (heroes/ld-neon.ts) with B's stand-in look; switching is an
 * import change in this file and the API below does not change.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Figure, Bubble, Badge, climbAt, stepDownAt, standOn, POSES } from '../../../heroes/ld-figures.ts';
 *
 *   // 1. A FIGURE (metres; the sign's origin is between the soles, x to the viewer's right, y up, z out of
 *   //    the sign's face toward the viewer)
 *   const f = new Figure({ role: 'climber' | 'boss' | 'leader' | 'scientist', name?: 'AI CORP.',
 *       height?: 1.8, ladder?: B's ladder (or spacing?: 2.0, rungRadius?: 0.016, width?: 1.4),
 *       poses?: PoseName[] (default: all), gas?: 'climber', tube?: 0.0085, seed?: 0, light?: 0 (point-light power),
 *       pointAngle?: 0.2 (rad above horizontal for pointL/R), plate?: true });
 *   group.add(f.group);
 *   f.update(cin, sub.t, { ft: sub.frameT, pose: 'climbL', ladder, rung: 3,   // stand on rung 3 of B's ladder…
 *                 at?: { pos, quat },                                    // …or anywhere (a roof): the soles' centre
 *                 level?: 1, strikeAt?: tOn, master?: boomEnvelope (1 lit .. 0 black), flicker?: 0 (badness),
 *                 glass?: 0 (0..1: the other poses' tubes as unlit glass, like a real animated sign's other frames) });
 *   POSES (L/R = the VIEWER's left/right): 'stand' (on a roof), 'stop' (halted on a rung, both hands on the rung
 *     above), 'climbL'/'climbR' (the L/R hand up on the rung above, the other on its rail, the other knee up),
 *     'lookL'/'lookR' (halted, head turned: a profile), 'pointL'/'pointR' (one arm out pointing, head turned),
 *     'shrug' (palms up), 'downL'/'downR' (stepping down: crouched on the rails, one foot reaching below).
 *   f.slot(name, pose?) → THREE.Vector3 (world, after update): 'headTop' (bubble anchor), 'head', 'chest'
 *     (badge), 'plate', 'handL', 'handR', 'shoulderL', 'shoulderR' (pennant), 'medal', 'pelvis'
 *   f.H (height, m), f.pose (the pose on screen after update), f.rung
 *   f.spheres() → contact-QA spheres (fists and soles, world) for kit/contact.ts
 *
 *   // 2. CLIMBING ON WORD TIMES (pure: a pose and a rung for a frame time)
 *   climbAt(ft, steps: number[], { from: rung, first?: 'L', rest?: 'stop', settle?: 0.6 }) → { pose, rung, k }
 *       before steps[0]: rest on `from`; at steps[k] the figure is on rung from+k+1, alternating climbL/climbR;
 *       `settle` s after the last step it rests (Infinity: keeps the last climbing pose)
 *   stepDownAt(ft, steps: number[], { from: rung, dwell?: 0.22 }) → { pose, rung, k }
 *       at each step a 'downL'/'downR' frame for `dwell` s, then 'stop' one rung lower (E's "Climb down.")
 *   standOn(ladder, rung, H) → { pos, quat }   the sign origin that puts the soles on rung `rung`
 *
 *   // 3. BUBBLES (origin at the bubble's centre, face +z; metres)
 *   const b = new Bubble({ kind: 'thought' | 'speech', text: SHARED.boss.bubble, id: 'ladder/boss/bubble',
 *       w?: 2.2, h?: 1.1, gas?: 'climber', textGas?: gas, tail?: [x, y] (the tip, bubble-local m: toward the
 *       speaker's head), arrow?: [x, y] (an arrow from the bubble's edge, this long and this way), seed? });
 *   b.update(cin, sub.frameT, { pos?, quat?, level?, textLevel?, strikeAt?, master? });   b.group, b.w, b.h, b.overflow
 *
 *   // 4. THE BADGE (a round sign on a rotating double-sided mount; origin at the disc's centre, spins about y)
 *   const g = new Badge({ front: { big: '80%', small: 'SURE I CAN TAME IT' }, back: { big: '1 IN 5', small: '…' },
 *       radius?: 0.45, frontGas?: 'gold', backGas?: 'danger', id, env?: cin.envMap });
 *   g.update(cin, sub.t, { ft: sub.frameT, front?: 0..1, back?: 0..1, frontStrike?: t0, backStrike?: t0, spin?: { t0, dur },
 *                 master? });   g.group, g.pivot (the turning part), g.showing(t) → 'front' | 'back'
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
export function climbAt(ft: number, stepTimes: number[], o: { from: number; first?: 'L' | 'R'; rest?: PoseName; settle?: number }) {
  let k = -1;
  for (let i = 0; i < stepTimes.length; i++) if (ft >= stepTimes[i]) k = i;
  const rest = o.rest ?? 'stop';
  if (k < 0) return { pose: rest, rung: o.from, k };
  const last = stepTimes[stepTimes.length - 1];
  const settle = o.settle ?? 0.6;
  if (k === stepTimes.length - 1 && ft >= last + settle) return { pose: rest, rung: o.from + k + 1, k };
  const firstL = (o.first ?? 'L') === 'L';
  const pose: PoseName = (k % 2 === 0) === firstL ? 'climbL' : 'climbR';
  return { pose, rung: o.from + k + 1, k };
}

export function stepDownAt(ft: number, stepTimes: number[], o: { from: number; dwell?: number; first?: 'L' | 'R' }) {
  let k = -1;
  for (let i = 0; i < stepTimes.length; i++) if (ft >= stepTimes[i]) k = i;
  if (k < 0) return { pose: 'stop' as PoseName, rung: o.from, k };
  const dwell = o.dwell ?? 0.22;
  const firstL = (o.first ?? 'L') === 'L';
  if (ft < stepTimes[k] + dwell) return { pose: ((k % 2 === 0) === firstL ? 'downL' : 'downR') as PoseName, rung: o.from - k, k };
  return { pose: 'stop' as PoseName, rung: o.from - k - 1, k };
}

// ---------------------------------------------------------------- text fitted in a box (stroke caps)
interface StrokeFit {
  cap: number;
  lines: string[];
  overflow: boolean;
}
/** wrap and size single-stroke caps into w × h (metres): the largest cap that fits (fit.ts's rules) */
export function fitStrokes(text: string, w: number, h: number, o: { id: string; maxCap?: number; minCap?: number; lineGap?: number; maxLines?: number }): StrokeFit {
  const words = text.toUpperCase().split(/ +/).filter(Boolean);
  const gap = o.lineGap ?? 0.55;
  const unitW = (s: string) => glyphLayout(s).width / 6; // width per metre of cap
  const tryCap = (cap: number) => {
    const lines: string[] = [];
    let line = '';
    for (const wd of words) {
      const next = line ? `${line} ${wd}` : wd;
      if (!line || unitW(next) * cap <= w) line = next;
      else {
        lines.push(line);
        line = wd;
      }
    }
    if (line) lines.push(line);
    const ok = lines.every((l) => unitW(l) * cap <= w + 1e-6) && lines.length * cap + (lines.length - 1) * cap * gap <= h + 1e-6 && lines.length <= (o.maxLines ?? 9);
    return { lines, ok };
  };
  const maxCap = Math.min(o.maxCap ?? h, h);
  const minCap = o.minCap ?? maxCap * 0.25;
  let lo = minCap;
  let hi = maxCap;
  let best = tryCap(lo);
  if (best.ok) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const r = tryCap(mid);
      if (r.ok) {
        lo = mid;
        best = r;
      } else hi = mid;
    }
  }
  const overflow = !best.ok;
  if (overflow && typeof window !== 'undefined') {
    const list = (window.__fitOverflows ??= []);
    if (!list.some((x) => x.id === o.id && x.text === text)) list.push({ id: o.id, text, need: `stroke caps at ${minCap.toFixed(3)} m in ${w.toFixed(2)} × ${h.toFixed(2)} m` });
    console.warn(`[fit] OVERFLOW ${o.id}: "${text}"`);
  }
  return { cap: lo, lines: best.lines, overflow };
}

/** lay fitted lines into a sign (centred on cx, cy in the frame's plane) */
function strokeLines(sign: NeonSign, fit: StrokeFit, o: { cx: number; cy: number; w: number; gas: Gas; id: string; radius: number; frame?: { origin: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3 }; gap?: number }) {
  const gap = o.gap ?? 0.55;
  const n = fit.lines.length;
  const blockH = n * fit.cap + (n - 1) * fit.cap * gap;
  const ids: number[] = [];
  const frame = o.frame ?? { origin: new THREE.Vector3(), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0) };
  fit.lines.forEach((line, i) => {
    const yMid = o.cy + blockH / 2 - fit.cap / 2 - i * fit.cap * (1 + gap);
    const origin = frame.origin.clone().addScaledVector(frame.right, o.cx).addScaledVector(frame.up, yMid);
    const r = sign.text(line, { frame: { origin, right: frame.right, up: frame.up }, box: { w: o.w, h: fit.cap * 1.25 }, gas: o.gas, id: `${o.id}#${i}`, radius: o.radius, maxCap: fit.cap, dive: 0.03 });
    ids.push(...r.tubes);
  });
  return ids;
}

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
  gas?: Gas;
  tube?: number;
  seed?: number;
  light?: number;
  pointAngle?: number;
  plate?: boolean;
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
}

interface BuiltPose {
  sign: NeonSign;
  draw: PoseDrawing;
  ids: number[];
}

export class Figure {
  readonly group = new THREE.Group();
  readonly H: number;
  readonly role: Role;
  readonly seed: number;
  private built = new Map<PoseName, BuiltPose>();
  pose: PoseName = 'stop';
  rung = 0;
  private light?: THREE.PointLight;
  private lightPower: number;

  constructor(readonly o: FigureOpts = {}) {
    this.H = o.height ?? DEF.height;
    this.role = o.role ?? 'climber';
    this.seed = o.seed ?? 0;
    this.lightPower = o.light ?? 0;
    const H = this.H;
    const spacing = o.ladder?.spacing ?? o.spacing ?? DEF.spacing;
    const rr = o.ladder?.rungRadius ?? o.rungRadius ?? DEF.rungRadius;
    const width = o.ladder?.width ?? o.width ?? DEF.width;
    const L = { s: spacing / H, rr: rr / H, w: width / 2 / H };
    const gas = o.gas ?? 'climber';
    const tube = o.tube ?? DEF.tube;
    for (const name of o.poses ?? POSES) {
      const draw = drawPose(name, this.role, L, { pointAngle: o.pointAngle, plate: o.plate ?? !!o.name });
      const sign = new NeonSign({ haloRadius: 0.05 });
      const ids: number[] = [];
      for (const s of draw.strokes) {
        const r = s.kind === 'outline' || s.kind === 'head' ? tube : tube * 0.75;
        ids.push(sign.tube(s.pts.map(([x, y]) => [x * H, y * H] as [number, number]), { gas, radius: r, dive: 0.035 }));
      }
      if (o.name && draw.slots.plate) {
        const [pw, ph] = draw.slots.plateSize ?? [0.17, 0.064];
        const c = draw.slots.plate;
        const fit = fitStrokes(o.name, pw * H * 0.84, ph * H * 0.6, { id: `ladder/figures/plate/${o.name}`, maxCap: ph * H * 0.6 });
        ids.push(...strokeLines(sign, fit, { cx: c[0] * H, cy: c[1] * H, w: pw * H * 0.84, gas, id: `ladder/figures/plate/${o.name}`, radius: Math.max(0.0035, fit.cap * 0.05) }));
      }
      sign.build();
      sign.group.visible = false;
      this.group.add(sign.group);
      this.built.set(name, { sign, draw, ids });
    }
    if (this.lightPower > 0) {
      this.light = new THREE.PointLight(LD.climber, 0, 0, 2);
      this.light.position.set(0, H * 0.6, 0.25);
      this.group.add(this.light);
    }
  }

  private place(u: FigureUpdate) {
    if (u.ladder) {
      const f = standOn(u.ladder, u.rung ?? 0, this.o.tube ?? DEF.tube);
      this.group.position.copy(f.pos);
      this.group.quaternion.copy(f.quat);
    } else if (u.at) {
      this.group.position.set(u.at.pos.x, u.at.pos.y, u.at.pos.z);
      if (u.at.quat) this.group.quaternion.copy(u.at.quat);
    }
  }

  update(cin: { lensUniforms: { uPxH: { value: number } } }, t: number, u: FigureUpdate = {}) {
    const ft = u.ft ?? t;
    const pose = u.pose && this.built.has(u.pose) ? u.pose : this.built.has('stop') ? 'stop' : [...this.built.keys()][0];
    this.pose = pose;
    this.rung = u.rung ?? this.rung;
    this.place(u);
    let lv = u.level ?? 1;
    if (u.strikeAt !== undefined) lv *= strike(ft, u.strikeAt, this.seed + 1);
    if (u.flicker) lv *= flicker(ft, this.seed + 7, u.flicker);
    const master = u.master ?? 1;
    const glass = u.glass ?? 0;
    for (const [name, b] of this.built) {
      const on = name === pose;
      b.sign.group.visible = on || glass > 0;
      if (!b.sign.group.visible) continue;
      b.sign.set(b.ids, on ? lv : 0);
      b.sign.update(cin as never, ft, { master, glass: on ? 1 : glass });
    }
    if (this.light) this.light.intensity = this.lightPower * lv * master;
  }

  /** a named point of the current (or given) pose, in world space (call after update) */
  slot(name: string, pose: PoseName = this.pose): THREE.Vector3 {
    const d = this.built.get(pose)?.draw ?? [...this.built.values()][0].draw;
    const p = d.slots[name] ?? d.slots.chest;
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(p[0] * this.H, p[1] * this.H, 0).applyMatrix4(this.group.matrixWorld);
  }

  /** contact-QA spheres: the fists and the soles (world) */
  spheres(): { c: THREE.Vector3; r: number; part: string }[] {
    const d = this.built.get(this.pose)!.draw;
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
  gas?: Gas;
  textGas?: Gas;
  tail?: [number, number];
  arrow?: [number, number];
  seed?: number;
  tube?: number;
}

export class Bubble {
  readonly group = new THREE.Group();
  readonly sign = new NeonSign({ haloRadius: 0.05 });
  readonly w: number;
  readonly h: number;
  readonly overflow: boolean;
  private ids: number[] = [];
  private textIds: number[] = [];
  constructor(readonly o: BubbleOpts) {
    const w = (this.w = o.w ?? 2.2);
    const h = (this.h = o.h ?? 1.1);
    const gas = o.gas ?? 'climber';
    const tube = o.tube ?? 0.009;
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
      box = { w: ai * 1.3 * S, h: bi * 1.25 * S };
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
      box = { w: (2 * a - 2 * r * 0.6) * S, h: 2 * b * 0.74 * S };
    }
    const ext = Math.max(a, b) + 0.6;
    const bounds = { x0: -ext, y0: -ext, x1: ext, y1: ext };
    const outline = tidy(contour(shape, bounds, 0.0025), () => false, { openAt: [0, -b * 1.2], step: 0.006, minLen: 0.02, openGap: 0.018 });
    for (const p of outline) this.ids.push(this.sign.tube(p.map(([x, y]) => [x * S, y * S] as [number, number]), { gas, radius: tube, dive: 0.035 }));
    trail.forEach((c, i) => {
      const r = 0.05 - i * 0.015;
      const ring = tidy(contour((x, y) => Math.hypot(x - c[0], y - c[1]) - r, { x0: c[0] - r - 0.02, y0: c[1] - r - 0.02, x1: c[0] + r + 0.02, y1: c[1] + r + 0.02 }, 0.0015), () => false, { step: 0.004, minLen: 0.005, openGap: 0.012 });
      for (const p of ring) this.ids.push(this.sign.tube(p.map(([x, y]) => [x * S, y * S] as [number, number]), { gas, radius: tube * 0.85, dive: 0.03 }));
    });
    if (o.arrow) {
      // an arrow sign from the bubble's edge, pointing at whoever "him" is
      const dir = new THREE.Vector2(o.arrow[0], o.arrow[1]);
      const L = dir.length();
      dir.normalize();
      const ex = (o.kind === 'thought' ? a * 0.98 : a) * S * Math.sign(dir.x || 1);
      const start: V2 = [Math.abs(dir.x) > 0.5 ? ex + dir.x * 0.08 : dir.x * a * S, Math.abs(dir.x) > 0.5 ? dir.y * b * S : (b * S + 0.08) * Math.sign(dir.y || 1)];
      const end: V2 = [start[0] + dir.x * L, start[1] + dir.y * L];
      const hl = Math.min(0.22, L * 0.4);
      const back = new THREE.Vector2(-dir.x, -dir.y);
      const h1 = back.clone().rotateAround(new THREE.Vector2(), 0.55).multiplyScalar(hl);
      const h2 = back.clone().rotateAround(new THREE.Vector2(), -0.55).multiplyScalar(hl);
      this.ids.push(this.sign.tube([start, end], { gas, radius: tube, dive: 0.035 }));
      this.ids.push(this.sign.tube([[end[0] + h1.x, end[1] + h1.y], end, [end[0] + h2.x, end[1] + h2.y]], { gas, radius: tube, dive: 0.035 }));
    }
    const fit = fitStrokes(o.text, box.w, box.h, { id: o.id, maxCap: box.h * 0.42 });
    this.overflow = fit.overflow;
    this.textIds = strokeLines(this.sign, fit, { cx: 0, cy: 0, w: box.w, gas: o.textGas ?? gas, id: o.id, radius: Math.max(0.005, fit.cap * 0.045) });
    this.sign.build();
    this.group.add(this.sign.group);
  }
  update(cin: { lensUniforms: { uPxH: { value: number } } }, ft: number, u: { pos?: THREE.Vector3Like; quat?: THREE.Quaternion; level?: number; strikeAt?: number; master?: number; textLevel?: number } = {}) {
    if (u.pos) this.group.position.set(u.pos.x, u.pos.y, u.pos.z);
    if (u.quat) this.group.quaternion.copy(u.quat);
    let lv = u.level ?? 1;
    if (u.strikeAt !== undefined) lv *= strike(ft, u.strikeAt, (this.o.seed ?? 0) + 3);
    this.group.visible = true;
    this.sign.set(this.ids, lv);
    this.sign.set(this.textIds, lv * (u.textLevel ?? 1));
    this.sign.update(cin as never, ft, { master: u.master ?? 1 });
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
  frontGas?: Gas;
  backGas?: Gas;
  env?: THREE.Texture;
  tube?: number;
}

export class Badge {
  /** placed by the caller; the spindle's centre */
  readonly group = new THREE.Group();
  /** the turning part (disc and both faces) */
  readonly pivot = new THREE.Group();
  readonly R: number;
  private faces: { sign: NeonSign; ring: number[]; text: number[] }[] = [];
  constructor(readonly o: BadgeOpts) {
    const R = (this.R = o.radius ?? 0.45);
    const tube = o.tube ?? 0.008;
    // the disc: painted steel, black, a little gloss; a steel spindle through it
    const steel = new THREE.MeshStandardMaterial({ color: LD.steel, metalness: 0.55, roughness: 0.42 });
    if (o.env) {
      steel.envMap = o.env;
      steel.envMapIntensity = 0.05;
    }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.03, 72).rotateX(Math.PI / 2), steel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 96), steel);
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, R * 2.5, 12), steel);
    this.pivot.add(disc, rim, spindle);
    this.group.add(this.pivot);
    const sides: [BadgeFace, Gas, number][] = [
      [o.front, o.frontGas ?? 'gold', 1],
      [o.back, o.backGas ?? 'danger', -1],
    ];
    for (const [face, gas, side] of sides) {
      const sign = new NeonSign({ haloRadius: 0.04 });
      const z = side * 0.034;
      const frame = { origin: new THREE.Vector3(0, 0, z), right: new THREE.Vector3(side, 0, 0), up: new THREE.Vector3(0, 1, 0) };
      const ring: number[] = [];
      for (const rr of [R * 0.9, R * 0.8]) {
        const pts: [number, number][] = [];
        const n = 96;
        const gap = 0.03 / rr;
        for (let i = 0; i <= n; i++) {
          const th = -Math.PI / 2 + gap + (i / n) * (Math.PI * 2 - 2 * gap);
          pts.push([rr * Math.cos(th), rr * Math.sin(th)]);
        }
        ring.push(sign.tube(pts, { gas, radius: tube * (rr > R * 0.85 ? 1 : 0.7), frame, dive: 0.025 }));
      }
      const text: number[] = [];
      const inner = R * 0.74;
      const bigFit = fitStrokes(face.big, inner * 1.5, inner * (face.small ? 0.5 : 0.8), { id: `${o.id}/big`, maxCap: inner * 0.42, maxLines: 1 });
      const bigY = face.small ? inner * 0.32 : 0;
      text.push(...strokeLines(sign, bigFit, { cx: 0, cy: bigY, w: inner * 1.5, gas, id: `${o.id}/big`, radius: Math.max(0.006, bigFit.cap * 0.05), frame }));
      if (face.small) {
        const sw = inner * 1.42;
        const smallFit = fitStrokes(face.small, sw, inner * 0.62, { id: `${o.id}/small`, maxCap: inner * 0.2 });
        text.push(...strokeLines(sign, smallFit, { cx: 0, cy: -inner * 0.36, w: sw, gas, id: `${o.id}/small`, radius: Math.max(0.0045, smallFit.cap * 0.055), frame }));
      }
      sign.build();
      this.pivot.add(sign.group);
      this.faces.push({ sign, ring, text });
    }
  }
  angle(t: number, spin?: { t0: number; dur: number }) {
    if (!spin) return 0;
    // half a turn with an overshoot and a settle (stand-in for D's SignMount spin)
    const freq = 1.1 / spin.dur;
    return Math.PI * springStep(t, spin.t0, freq, 0.42);
  }
  showing(t: number, spin?: { t0: number; dur: number }): 'front' | 'back' {
    const a = this.angle(t, spin);
    return Math.cos(a) >= 0 ? 'front' : 'back';
  }
  update(cin: { lensUniforms: { uPxH: { value: number } } }, t: number, u: { ft?: number; front?: number; back?: number; frontStrike?: number; backStrike?: number; spin?: { t0: number; dur: number }; master?: number } = {}) {
    const ft = u.ft ?? t;
    this.pivot.rotation.y = this.angle(t, u.spin);
    const lv = [u.front ?? 1, u.back ?? 1];
    if (u.frontStrike !== undefined) lv[0] *= strike(ft, u.frontStrike, 11);
    if (u.backStrike !== undefined) lv[1] *= strike(ft, u.backStrike, 13);
    this.faces.forEach((f, i) => {
      f.sign.set([...f.ring, ...f.text], lv[i]);
      f.sign.update(cin as never, ft, { master: u.master ?? 1 });
    });
  }
}

export { BODY };
