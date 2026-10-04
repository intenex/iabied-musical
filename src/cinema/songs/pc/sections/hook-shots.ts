import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, shake, lerp } from '../../../kit/anim.ts';
import { minJerk, easeIO } from '../../../kit/motion.ts';
import { HUD, mono, callout } from '../../../hud.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import type { RoomState } from '../../../heroes/pc-room.ts';
import { GAUGE, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';
import { SHARED, HOOK, FINAL } from '../copy.ts';
import type { PcSet } from './hook-set.ts';
import type { HookT } from './hook-time.ts';

/**
 * The HOOK's and the FINAL's shots (builder B): the same choreography on THE
 * GAUGE, different angles in the final, and the final's last shot is the
 * pull-back to the AI MIND twin. Shots are chosen from sub.frameT and move on
 * sub.t (docs/07-cinema.md). Every shot starts on a named word (hook-time.ts).
 *
 * Tweakable constants (seconds, metres, degrees):
 */
/** whiteout on "Gone.": this many output frames at full white, then it falls off over GONE_FLASH_FALL */
export const GONE_FLASH_FRAMES = 2;
export const GONE_FLASH_FALL = 0.35;
/** handheld kick on "Gone." (metres) and its decay (s) */
export const GONE_SHAKE = 0.012;
export const GONE_SHAKE_DECAY = 0.5;
/** the macro lenses: aperture radius (m) for the tubes and the dial */
export const AP_NIXIE = 0.0032;
export const AP_DIAL = 0.0026;
/** the hooded lamp over the gauges (A's room state gaugeLight; 1 blows out the cream dial) */
export const GAUGE_LAMP = 0.75;
/** the grade's contrast for the gauge shots */
export const GRADE_CONTRAST = 1.16;
/** the grade's exposure for the gauge shots */
export const GRADE_EXPOSURE = 0.92;
/** the fluorescent master during B's gauge shots (A's room state lights) */
export const HALL_LIGHTS = 0.5;
/** the final's pull-back to the AI MIND twin: starts this long after "But", lands by "line" */
export const PULL_LEAD = 0.1;
/** a whole gauge's frame height in 16:9 (m): the 0.81 m instrument high in frame, the lyric under it */
export const WHOLE_H = 1.1;
/** the lyric's place under a whole gauge (fraction of the frame height) */
export const LOW_UNDER = 0.92;
/** the final's SAFE close-up: frame height (m) in 16:9 */
export const F_SAFE_H = 0.42;
/** the hook's MATH shot ends on the dial's upper half: frame height (m) in 16:9 */
export const MATH_END_H = 0.38;
/** the HAIR bracket draws in on "hair", over this long */
export const BRACKET_DUR = 0.45;

type Mode = 'hook' | 'final';
type Cam = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; aperture: number; roll: number; focus?: number };
interface Shot {
  id: string;
  t0: number;
  t1: number;
  cam(t: number, u: number, out: Cam): void;
  /** the lyric's look in 16:9, and in 9:16 when it differs */
  look?: LyricLook;
  lookP?: LyricLook;
}

export interface ShotKit {
  mode: Mode;
  set: PcSet;
  T: HookT;
  shots: Shot[];
  start: number;
  end: number;
  shotAt(t: number): Shot;
  prepare(ctx: SectionCtx, t: number): void;
  update(ctx: SectionCtx, sub: SubFrame): void;
  shutter(t: number): number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** dark ink for HUD marks over the cream dial face */
const INK = '#1B1A17';

export function gaugeShots(ctx: SectionCtx, set: PcSet, mode: Mode): ShotKit {
  const T = mode === 'hook' ? set.H : set.F;
  const [start, end] = ctx.clock.range(mode);
  const portrait = () => ctx.cin.portrait;
  const NIX = set.at('nixies');
  const DIAL = set.at('dial');
  const CEN = set.at('center');
  const SAFE = set.at('safe');
  const TWD = set.at('dial', true);
  const TWC = set.at('center', true);
  const HAIRP = set.dialAt(10036, GAUGE.dial.r * 0.86);
  const LINEP = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.78);
  /** the gauge housing's bottom edge (world y) */
  const GAUGE_BOTTOM = CEN.y - (GAUGE.h / 2) * ROOM_SCALE;
  /** any gauge whole in frame, centred (portrait fits the width), the lyric zone under it */
  const wholeGaugeAt = (c: THREE.Vector3, p: boolean) => {
    const fov = p ? 34 : 30;
    const h = p ? 0.64 / ctx.cin.camera.aspect : WHOLE_H;
    const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const target = V(c.x, c.y + 0.405 - h * 0.44, c.z);
    return { pos: V(target.x - 0.12, target.y + 0.03, target.z + dist), target, fov };
  };

  /** the whole reactor gauge, a little from the left (so the AI twin on the right stays out of the hook) */
  const wholeGauge = (p: boolean, tight = 0) => {
    const fov = p ? 34 : 30;
    // frame height to fit (portrait fits the width); `tight` 0..1 closes in to just the instrument
    const h = p ? lerp(0.64 / ctx.cin.camera.aspect, 1.0, tight) : lerp(WHOLE_H, WHOLE_H - 0.08, tight);
    const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    // aimed low: the gauge rides high, the plain panel under it keeps the lyric zone clear of the lamps; in 16:9
    // aimed left of it too, so the frame's right edge stops short of the AI twin (its plate starts at x ≈ 0.14)
    const halfW = (h / 2) * ctx.cin.camera.aspect;
    const target = V(p ? CEN.x : Math.min(CEN.x, 0.12 - halfW), CEN.y + 0.405 - h * 0.44, CEN.z);
    return { pos: V(target.x - 0.16, target.y + 0.03, target.z + dist), target, fov };
  };
  /** the nixie row in macro (portrait: the row low in frame, plain panel above it for the lyric) */
  const nixieCam = (p: boolean, dx: number, dy: number, o: Cam) => {
    o.pos.set(NIX.x + dx * (p ? 0.4 : 1), NIX.y - 0.035 + dy, NIX.z + (p ? 0.92 : 0.36));
    o.target.set(NIX.x + dx * (p ? 0.12 : 0.25), NIX.y + (p ? 0.075 : -0.004), NIX.z);
    o.fov = p ? 34 : 30;
    o.aperture = AP_NIXIE;
  };
  const shots: Shot[] = [];
  const add = (s: Shot) => shots.push(s);
  if (mode === 'hook') {
    add({
      id: 'NIXIES',
      t0: -Infinity,
      t1: T.safe,
      cam(t, u, o) {
        const k = easeIO(seg(t, start, T.safe), 1.6, 2.4);
        nixieCam(portrait(), lerp(0.12, -0.05, k), 0, o);
        o.roll = -0.02;
      },
      look: { place: 'low' },
      lookP: { place: 'high' },
    });
    add({
      id: 'SAFE',
      t0: T.safe,
      t1: T.h3,
      cam(t, u, o) {
        // the whole instrument: 10,006 on the tubes and SAFE lit under them, one read (the twin stays out of frame)
        const f = wholeGauge(portrait());
        o.pos.copy(f.pos).add(V(0, 0, -0.06 * u));
        o.target.copy(f.target);
        o.fov = f.fov;
        o.aperture = 0.004;
        o.roll = 0;
      },
      look: { place: LOW_UNDER },
    });
    add({
      id: 'RUN',
      t0: T.h3,
      t1: T.gone,
      cam(t, u, o) {
        const p = portrait();
        const k = easeIO(seg(t, T.h3, T.h3SixtyFive + 0.5), 1.4, 2.6);
        if (p) {
          // 9:16: the instrument held (a drift, no push: the two-line lyric needs the panel under it)
          const f = wholeGauge(true, 0);
          o.pos.copy(f.pos).add(V(0.03 * k, 0, -0.06 - 0.03 * k));
          o.target.copy(f.target);
          o.fov = f.fov;
          o.aperture = 0.004;
        } else {
          const f = wholeGauge(false);
          const a = f.pos.clone().add(V(0, 0, -0.06));
          const b = V(NIX.x + 0.03, NIX.y - 0.03, NIX.z + 0.33);
          o.pos.lerpVectors(a, b, k);
          o.pos.x += 0.01 * Math.sin(t * 0.7);
          o.target.lerpVectors(f.target, V(NIX.x + 0.01, NIX.y - 0.005, NIX.z), k);
          o.fov = 30;
          o.aperture = lerp(0.004, AP_NIXIE, k);
        }
        o.roll = -0.015 * k;
      },
      look: { place: LOW_UNDER },
    });
  } else {
    add({
      id: 'F-OPEN',
      t0: -Infinity,
      t1: T.h1Make,
      cam(t, u, o) {
        // the dark room after "Shut it down": THE GAUGE strikes again, seen from the left along the board
        const p = portrait();
        const k = easeIO(u, 1.5, 2.5);
        const f = wholeGauge(p);
        o.pos.copy(f.pos).add(V(-0.35 + 0.15 * k, 0.02, 0.25 - 0.15 * k));
        o.target.copy(f.target);
        o.fov = f.fov;
        o.aperture = 0.006;
        o.roll = 0.01;
      },
      look: { place: LOW_UNDER },
    });
    add({
      id: 'F-NIXIES',
      t0: T.h1Make,
      t1: T.safe,
      cam(t, u, o) {
        const k = easeIO(u, 1.6, 2.4);
        nixieCam(portrait(), lerp(-0.12, 0.03, k), 0.05, o);
        o.roll = 0.02;
      },
      look: { place: 'low' },
      lookP: { place: 'high' },
    });
    add({
      id: 'F-SAFE',
      t0: T.safe,
      t1: T.h3,
      cam(t, u, o) {
        // the SAFE lamp burning green on its engraved plate, the dial's lower half above it, panel below for the lyric
        const p = portrait();
        const fov = p ? 34 : 30;
        const h = p ? 0.5 : F_SAFE_H;
        const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
        o.target.set(SAFE.x + (p ? 0.02 : 0.07), SAFE.y + 0.02 + (p ? 0.04 : 0), SAFE.z);
        o.pos.set(o.target.x + 0.07, o.target.y + 0.03, SAFE.z + dist * (1 - 0.05 * u));
        o.fov = fov;
        o.aperture = 0.003;
        o.roll = 0;
      },
      look: { place: LOW_UNDER },
    });
    add({
      id: 'F-RUN',
      t0: T.h3,
      t1: T.gone,
      cam(t, u, o) {
        const p = portrait();
        const k = easeIO(seg(t, T.h3, T.h3SixtyFive + 0.5), 1.4, 2.6);
        if (p) {
          const f = wholeGauge(true, 0);
          o.pos.copy(f.pos).add(V(0.25 * (1 - k), -0.05, -0.06));
          o.target.copy(f.target);
          o.fov = f.fov;
          o.aperture = 0.004;
        } else {
          o.pos.set(NIX.x - 0.02, NIX.y - lerp(0.25, 0.06, k), NIX.z + lerp(0.75, 0.34, k));
          o.target.set(NIX.x, NIX.y - lerp(0.05, 0.004, k), NIX.z);
          o.fov = 30;
          o.aperture = AP_NIXIE;
        }
        o.roll = 0.01;
      },
      look: { place: LOW_UNDER },
    });
  }
  // the shared middle: GONE, HAIR, then MATH (hook) or LINE (final)
  add({
    id: 'GONE',
    t0: T.gone,
    t1: T.h5,
    cam(t, u, o) {
      // GONE burning red under the ringing needle; handheld kick
      const p = portrait();
      const s = shake(t, GONE_SHAKE * Math.exp(-(t - T.gone) / GONE_SHAKE_DECAY), 7);
      const side = mode === 'hook' ? 1 : -1;
      const h = p ? 0.42 / ctx.cin.camera.aspect : 0.6;
      const fov = p ? 34 : 32;
      const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
      o.target.set(DIAL.x + side * 0.03, GAUGE_BOTTOM + h * 0.3, DIAL.z);
      o.pos.set(o.target.x + side * 0.16, o.target.y + 0.06, DIAL.z + dist * (1 - 0.05 * u)).add(s);
      o.fov = fov;
      o.aperture = 0.004;
      o.roll = side * 0.035;
    },
    look: { place: LOW_UNDER },
  });
  add({
    id: 'HAIR',
    t0: T.h5,
    t1: T.h7,
    cam(t, u, o) {
      // the dial's top in macro: the flags at 10,006 and 10,065 a hair apart, a little above centre so the
      // lyric falls between the 10,000 numeral and the hub
      const p = portrait();
      const k = easeIO(seg(t, T.h5, T.h6Gone + 0.4), 1.5, 2.5);
      const side = mode === 'hook' ? 1 : -1;
      o.target.copy(HAIRP);
      o.target.y -= p ? 0.03 : 0.012;
      o.pos.set(HAIRP.x + side * 0.025, o.target.y - 0.04, HAIRP.z + (p ? lerp(0.4, 0.33, k) : lerp(0.27, 0.2, k)));
      o.fov = p ? 32 : 28;
      o.aperture = AP_DIAL;
      o.roll = -side * 0.02;
    },
    look: { place: 'low' },
  });
  if (mode === 'hook') {
    add({
      id: 'MATH',
      t0: T.h7,
      t1: T.h8,
      cam(t, u, o) {
        // TABLE 4-1 and the slide rule on the open manual ("the math") → crane up to the dial as the red line
        // goes on at 10,065 ("where that line is")
        const p = portrait();
        const k = easeIO(seg(t, T.h7Math + 0.2, T.h7Where - 0.02), 1.6, 2.4);
        const n = set.manual.normal();
        const tbl = set.manual.boxAt('L', 'table');
        const down = new THREE.Vector3(0, -1, 0).applyQuaternion(set.manual.group.quaternion);
        const d0 = p ? 0.5 : 0.3;
        const a = tbl.clone().addScaledVector(n, d0).addScaledVector(down, d0 * 0.35);
        a.x += 0.012 * Math.sin(t * 0.8);
        const fov = p ? 34 : 30;
        const h = p ? 0.36 / ctx.cin.camera.aspect : MATH_END_H;
        const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
        const tb = V(DIAL.x + 0.035, DIAL.y + (p ? 0.02 : 0.06), DIAL.z);
        const b = V(tb.x + 0.05, tb.y - 0.02, DIAL.z + dist);
        o.pos.lerpVectors(a, b, k);
        o.pos.z += 0.1 * Math.sin(Math.PI * k);
        o.target.lerpVectors(tbl, tb, k);
        if (t > T.h7Line + 0.3) o.pos.z -= 0.04 * minJerk(seg(t, T.h7Line + 0.3, T.h8 + 0.4));
        o.fov = fov;
        o.aperture = lerp(0.0025, 0.0035, k);
        o.roll = 0;
      },
      look: { place: 'low' },
    });
    add({
      id: 'BLANK',
      t0: T.h8,
      t1: Infinity,
      cam(t, u, o) {
        // truck right off the reactor's dial onto the dark second dial: blank, its plate out of frame, soft
        const p = portrait();
        const k = easeIO(seg(t, T.h8Knows - 0.2, T.h8Line + 0.6), 1.5, 3);
        const a = V(DIAL.x + 0.09, DIAL.y + 0.02, DIAL.z + (p ? 0.9 : 0.57));
        const b = V(TWD.x - 0.2, TWD.y - 0.04, TWD.z + (p ? 0.8 : 0.5));
        o.pos.lerpVectors(a, b, k);
        o.target.lerpVectors(V(DIAL.x + 0.03, DIAL.y + 0.04, DIAL.z), V(TWD.x - 0.02, TWD.y - 0.03, TWD.z), k);
        o.fov = p ? 36 : 32;
        // the blank dial stays soft: focus falls short of it (an edge-of-frame glimpse)
        o.aperture = lerp(0.004, 0.009, k);
        o.focus = lerp(o.pos.distanceTo(o.target), o.pos.distanceTo(o.target) * 0.7, k);
        o.roll = 0;
      },
      look: { place: 'low' },
    });
  } else {
    add({
      id: 'F-LINE',
      t0: T.h7,
      t1: T.h8,
      cam(t, u, o) {
        // along the painted red line in macro, rim inwards, then back to the whole dial ("where that line is")
        const p = portrait();
        const k = easeIO(seg(t, T.h7, T.h7Where), 1.5, 2.5);
        const k2 = easeIO(seg(t, T.h7Line - 0.2, T.h8), 1.5, 2.5);
        const rim = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.98), inner = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.62);
        const tp = rim.clone().lerp(inner, k);
        o.target.copy(tp).lerp(V(DIAL.x + 0.03, DIAL.y + 0.04, DIAL.z), k2);
        o.pos.set(tp.x + 0.05, tp.y - 0.06, tp.z + (p ? 0.3 : 0.18)).lerp(V(DIAL.x + 0.08, DIAL.y + 0.02, DIAL.z + (p ? 0.9 : 0.55)), k2);
        o.fov = p ? 34 : 30;
        o.aperture = lerp(0.0025, 0.0035, k2);
        o.roll = -0.03 * (1 - k2);
      },
      look: { place: 'low' },
    });
    add({
      id: 'F-PULL',
      t0: T.h8,
      t1: Infinity,
      cam(t, u, o) {
        const p = portrait();
        // the reactor's dial with its red line → back and across: both gauges → settle on the AI MIND twin
        const k1 = easeIO(seg(t, T.h8 + PULL_LEAD, T.h8Knows + 1.0), 1.4, 2.2);
        const k2 = easeIO(seg(t, T.h8Knows + 0.5, T.h8Line + 0.4), 1.6, 2.8);
        const a = V(DIAL.x + 0.08, DIAL.y + 0.02, DIAL.z + (p ? 0.9 : 0.55));
        const mid = V((CEN.x + TWC.x) / 2, CEN.y - 0.06, CEN.z + (p ? 4.1 : 1.85));
        const tw = wholeGaugeAt(TWC, p);
        o.pos.lerpVectors(a, mid, k1).lerp(tw.pos, k2);
        o.pos.z -= 0.04 * seg(t, T.h8Line + 0.4, end);
        const ta = V(DIAL.x + 0.03, DIAL.y + 0.04, DIAL.z);
        const tm = V((CEN.x + TWC.x) / 2, CEN.y - 0.02, CEN.z);
        o.target.lerpVectors(ta, tm, k1).lerp(tw.target, k2);
        o.fov = p ? 36 : 32;
        o.aperture = lerp(0.0035, 0.005, k1);
        o.roll = 0;
      },
      look: { place: LOW_UNDER },
    });
  }
  const shotAt = (t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[shots.length - 1];
  const cam: Cam = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, aperture: 0, roll: 0 };

  const roomState = (t: number): RoomState => {
    if (mode === 'final')
      // the room as v3 leaves it (pc-e): dark after the drop, amber emergency lamps, the reactor's four curse
      // lamps steady with its three CAN'T tiles, the AI panel dark after OFF was thrown
      return {
        lights: 0,
        tubes: 0,
        emergency: 1,
        needles: 0,
        lamps: 0,
        reactor: { lamps: [0.92, 0.92, 0.92, 0.92], extraPhrases: 3, power: 1 },
        ai: { slide: 1, power: 0 },
        off: 1,
        specimen: 1,
        chart: { light: 1 },
        crt: { power: 0 },
        gaugeLight: 0,
      };
    return { reactor: { lamps: [1, 1, 0, 0] }, ai: { slide: 1 }, gaugeLight: GAUGE_LAMP, lights: HALL_LIGHTS };
  };

  return {
    mode,
    set,
    T,
    shots,
    start,
    end,
    shotAt,
    prepare() {},
    update(ctx2, sub) {
      const { cin } = ctx2;
      set.update(sub.t, roomState(sub.t));
      const s = shotAt(sub.frameT);
      const s0 = Math.max(s.t0, start), s1 = Math.min(s.t1, end);
      cam.focus = undefined;
      s.cam(sub.t, seg(sub.t, s0, s1), cam);
      cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: cam.aperture, roll: cam.roll, focus: cam.focus });
      // "Gone.": two frames of white, then it falls away
      const fg = sub.frameT - T.gone;
      if (fg >= 0 && fg < GONE_FLASH_FRAMES / 30 + GONE_FLASH_FALL) {
        cin.grade.flash = fg < GONE_FLASH_FRAMES / 30 ? 1 : 1 - smooth(seg(fg, GONE_FLASH_FRAMES / 30, GONE_FLASH_FRAMES / 30 + GONE_FLASH_FALL));
        cin.grade.flashColor = [1, 0.96, 0.9];
      }
      cin.grade.bloom = s.id === 'HAIR' || s.id === 'MATH' ? 0.24 : 0.4;
      cin.grade.halation = s.id === 'HAIR' ? 0.12 : 0.22;
      cin.grade.exposure = GRADE_EXPOSURE;
      cin.grade.vignette = 0.45;
      cin.grade.contrast = GRADE_CONTRAST;
      cin.grade.lift = [0.0, 0.002, 0.004];
    },
    shutter(t) {
      const s = shotAt(t);
      return s.id === 'GONE' || s.id === 'MATH' ? 0.3 : 0.5;
    },
  };
}

/** the HUD over the hook's and final's shots: the HAIR bracket, CALCULATED IN ADVANCE, the final's NO RED LINE */
export function gaugeHud(ctx: SectionCtx, kit: ShotKit, t: number) {
  const { cin } = ctx;
  const c = cin.hud;
  const T = kit.T;
  const s = kit.shotAt(t);
  const k = cin.portrait ? 1.9 : 1.6;
  if (s.id === 'HAIR') {
    // the two flags' tips, projected; the bracket between them on "hair"
    const a = cin.project(kit.set.dialAt(10006, GAUGE.dial.r * 0.99));
    const b = cin.project(kit.set.dialAt(10065, GAUGE.dial.r * 0.99));
    const u = minJerk(seg(t, T.h6Hair, T.h6Hair + BRACKET_DUR));
    const fade = 1 - seg(t, T.h7 - 0.25, T.h7);
    if (u > 0 && fade > 0) {
      const lift = 34 * k;
      c.save();
      c.globalAlpha = fade;
      c.strokeStyle = INK;
      c.lineWidth = 2.4;
      const ax = a.x, bx = a.x + (b.x - a.x) * u;
      const y = Math.min(a.y, b.y) - lift;
      c.beginPath();
      c.moveTo(ax, a.y - 10);
      c.lineTo(ax, y);
      c.lineTo(bx, y);
      if (u > 0.98) c.lineTo(b.x, b.y - 10);
      c.stroke();
      if (u > 0.6) {
        c.globalAlpha = fade * seg(u, 0.6, 1);
        mono(c, Math.round(20 * k), 600);
        const label = SHARED.sparks.hair;
        const w = c.measureText(label).width + 20 * k;
        const cx = (a.x + b.x) / 2;
        c.fillStyle = INK;
        c.fillRect(cx - w / 2, y - 36 * k, w, 28 * k);
        c.fillStyle = '#F1EAD6';
        c.textAlign = 'center';
        c.fillText(label, cx, y - 15 * k);
      }
      // the two flags' names
      const tag = (p: { x: number; y: number }, txt: string, col: string, tt: number, dx: number) => {
        const a2 = seg(t, tt, tt + 0.3) * fade;
        if (a2 <= 0) return;
        c.globalAlpha = a2;
        mono(c, Math.round(16 * k), 700);
        c.fillStyle = col;
        c.textAlign = dx < 0 ? 'right' : 'left';
        c.fillText(txt, p.x + dx * 18 * k, p.y + 30 * k);
      };
      tag(a, HOOK.safeFlag, '#13602E', T.h6Safe, -1);
      tag(b, HOOK.goneFlag, '#9A160F', T.h6Gone, 1);
      c.restore();
    }
  }
  if (s.id === 'MATH' && kit.mode === 'hook') {
    const a = seg(t, T.h7Line + 0.25, T.h7Line + 0.6) * (1 - seg(t, T.h8 - 0.2, T.h8));
    if (a > 0) {
      const p = cin.project(kit.set.dialAt(GAUGE.redLine, GAUGE.dial.r * 1.05));
      c.save();
      c.globalAlpha = a;
      const r = fitText(c, SHARED.gauge.inAdvance, { x: p.x + 24 * k, y: p.y - 40 * k, w: 360 * k, h: 34 * k }, {
        id: 'pc/hook/in-advance',
        family: 'Martian Mono',
        weight: 600,
        maxSize: 18 * k,
        minSize: 10,
        upper: true,
        align: 'left',
        valign: 'middle',
        maxLines: 1,
        padding: 6,
      });
      c.fillStyle = '#E0302A';
      c.fillRect(r.box.x, r.box.y, r.lines[0].w + 16, r.box.h);
      c.fillStyle = '#FFF4EC';
      c.translate(4, 0);
      drawFitted(c, r);
      c.restore();
    }
  }

  if (s.id === 'F-PULL') {
    const a = seg(t, T.h8Line + 0.5, T.h8Line + 0.9);
    if (a > 0) {
      const hub = cin.project(kit.set.at('dial', true));
      const r = 150 * (cin.portrait ? 1.1 : 1);
      const right = !cin.portrait;
      // AI blue, never red: a red ring round this dial would read as the red line it hasn't got (director r1 note 2)
      callout(c, hub.x, hub.y, r, right ? hub.x + r * 1.9 : hub.x + r * 0.2, right ? hub.y - r * 0.8 : hub.y - r * 1.55, FINAL.noLine, FINAL.nobody, a, HUD.blue, cin.portrait ? k : 2.3, HUD.bone);
    }
  }
}

/** the read-along line's look per shot (the GAUGE's nixie-orange caps; placement keeps clear of the tubes) */
export function gaugeLook(ctx: SectionCtx, kit: ShotKit, t: number): LyricLook {
  const s = kit.shotAt(t);
  return { place: 'low', ...((ctx.cin.portrait ? s.lookP ?? s.look : s.look) ?? {}) };
}
