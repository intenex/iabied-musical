import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB, NOBODY_ARRIVE } from '../look.ts';
import { SHARED } from '../copy.ts';
import { Ladder, LADDER, darkShot, boomBack, boomAmbient, BACK } from '../../../heroes/ld-ladder.ts';
import { Figure, climbAt } from '../../../heroes/ld-figures.ts';
import { contactCheck } from '../../../kit/contact.ts';
import { hit, smooth, seg, easeInOutCubic } from '../../../kit/anim.ts';
import { hookTimes, type HookTimes } from './b-time.ts';
import { hookLadder, hookSteps, hookFar, hookFoot, HOOK_FOOT, type HookPlan } from './b-hook.ts';
import { CompanySign } from '../../../heroes/ld-signs.ts';
import { Night } from '../../../heroes/ld-night.ts';
import { ease, dip, kickAt } from './cam.ts';

/**
 * HOOK 1 (31.57–56.52, builder B): ONE COMPANY'S LADDER, rungs 2–4 (the gang chant, `choir`). Every "Climb" strikes
 * a rung with the stomp and the climber steps up onto it; every number strikes that rung's PAYOUT to the dollar;
 * then the climb goes on past the book's last price into dark glass and cloud, the climber alone in its own light,
 * the ×5 arrows promising more up into the dark, "(boom)" = black, one `??` sputtering in it, and the lights back
 * on "Nobody knows": every TOP RUNG? the same `??`. Shots (frame-time windows from the sung words, b-time.ts):
 *   S1a echo     31.57 → "fifty" − 0.22 rung 2 strikes on "Climb", the climber steps up; tower 4 in the right background
 *                                      strikes its rung on "(climb)" (the echo). A slow crane, a kick on the stomp.
 *   S1b step     → 2nd "Climb"         close on the ladder and PAYOUT 2: $50,000,000,000 on "fifty".
 *   S2 list      → 3rd "Climb"         along the PAYOUT column from its outer end: $10B, $50B stacked; rung 3 and
 *                                      $250,000,000,000 strike on "two-fifty". Drifting in.
 *   S3 trillion  → 4th "Climb"         front-on PAYOUT 4: $1,250,000,000,000 on "trillion"; pull back on "and a
 *                                      quarter" until the ladder comes in at the right: the sign is wider than it.
 *   S4 into      → "In"                rung 5 strikes, its PAYOUT stays dark (the book stops at rung 4); the camera
 *                                      cranes up the dark rungs as a TOP RUNG? `??` sputters on beside each one ("nobody",
 *                                      "knows", "where": rungs 6–8), up to where the ladder vanishes into the cloud.
 *   S5 dark      → "Every"             THE "IN THE DARK" FRAME (ld-ladder darkShot, rung 5; D's loop repeats it): the
 *                                      climber alone in its own light; the cloud closes a notch on each "dark".
 *   S6 x5        → "And"               the ×5 arrows light one per word up the PAYOUT column, the camera climbing
 *                                      with them, into the dark plates above rung 4.
 *   S7 top       → "(boom)"            from under the climber, tilt up into the black.
 *   S8 black     → "Nobody"            black on one frame (every tube, every tower); ≈0.9 s after the boom the top
 *                                      lit rung's `??` sputters alone in the black, red on the wet steel.
 *   S9 rack      → 56.52               the lights come back; along the TOP RUNG? column from the side, focus racking
 *                                      up it, rung after rung the same `??`; on "top" the highest one.
 * Constants for every shot are at the top of this file; EDIT.md › B has the table.
 */

// ---------------------------------------------------------------- tweakables
/** the shots that take b-hook's HOOK_FAR (the city's windows under the horizon, the boards' glow in the rain): the
 *  frontal shots on the lit boards. The crane into the cloud, "In the dark", the tilt up, the black and the rack keep
 *  their own night */
const FAR_SHOTS = ['echo', 'step', 'list', 'trillion', 'x5'];
/** the row tower this hook climbs (A's row: 0..7 left to right, 16 m apart) and the one that echoes "(climb)" */
export const HERO_TOWER = 3;
export const ECHO_TOWER = 4;
/** the climbers' companies (SHARED.companies index; the film's rule: tower i wears companies[i], so the hero
 *  ladder is AI CORP.'s, the boss's own ladder from 68.78) */
const HERO_CO = HERO_TOWER;
const ECHO_CO = ECHO_TOWER;
/** S2 (16:9): the aim's height up the ladder: high enough that the climber at the top right stands clear of the read-along */
const LIST_AIM = 3.75;
/** the climber's light on the ladder around it (ld-figures `light`): it shows the dark glass rungs it reaches for */
const CLIMBER_LIGHT = 2.6;
/** hook 1's plan: the climber starts on rung 1 (A's intro); PAYOUT 1 is already lit; 2–4 strike on their numbers */
const plan = (T: HookTimes): HookPlan => ({ from: 1, payout: [-1e9, T.fifty, T.twoFifty, T.trillion] });
/** the rung the climber stands on for "In the dark" (ld-ladder darkShot; D's loop uses DARK_RUNG + 1) */
const DARK_RUNG = 5;
/** the cut from the echo shot to the close PAYOUT 2 comes this long before "fifty" */
const FIFTY_LEAD = 0.22;
/** the camera kick on each "Climb" (m) and its decay (s) */
const KICK = 0.035;
const KICK_TAU = 0.16;
/** grade: hook 1 is the coolest of the three hooks (the grade gets hotter each time) */
const GRADE = { exposure: 1.0, bloom: 0.5, bloomRadius: 0.85, halation: 0.32, saturation: 1.04, contrast: 1.08 };
/** apertures (world m) */
/** "nobody knows where the ladder ends": the TOP RUNG? `??`s that sputter on up the dark rungs above rung 5, one per
 *  word (rungs 6, 7, 8: the last at the cloud's edge), the cloud's base there (ladder-local y), and the shot's exposure */
const INTO_TOPS = ['nobody', 'knows', 'where'] as const;
const INTO_CLOUD = 8.75;
const INTO_EXPOSURE = 1.5;
/** the book's priced rungs: PAYOUT numerals above them (our arithmetic) stay hidden until struck (none are in hook 1) */
const BOOK = 4;
/** the shutter (fraction of a frame) for the fast crane into the cloud */
const FAST_SHUTTER = 0.35;
/** the dark rungs' electrode embers (ld-ladder standby): the ladder visibly going on up into the cloud */
const STANDBY = 0.85;
/** exposure multiplier in the blackout (only the `??` is lit, so this lifts it alone) */
const BLACK_EXPOSURE = 1.6;
/** the haze between the signs (ld-night multiplier): lower than the night's default so the numerals stay crisp */
const HAZE = 0.55;
const AP = { wide: 0.035, mid: 0.05, rack: 0.075 };
/** the calm pass (2026-10-23): one eased move per shot, never a whip or a stepped climb
 *  TRILLION_PULL: S3's pull back starts `lead` s after "trillion" and lands `land` s before the cut, `back` m out
 *  X5_RISE: S6 cranes this far (m) in ONE min-jerk move across the six words while the arrows chase up past it (it
 *           climbed in a step per word, 5.5 m); X5_LEAD/X5_LAND: s before the first word and after the last
 *  TOP_TILT: S7's tilt up into the black (m the aim rises at the ladder; the lens's pitch is eased evenly) */
const TRILLION_PULL = { lead: 0.2, land: 0.05, back: 2.3, side: 1.05 };
const X5_RISE = 2.6;
/** S6 9:16: the lens's x and distance and the aim's x (ladder-local m), wide enough that every lit PAYOUT is whole
 *  (sweep 9: from x −3.4 at 9.6 m aimed at −2.6, the plates' $ and first digits were off the left edge) */
const X5_P = { x: -3.9, d: 11.4, aimX: -3.8 };
const X5_LEAD = 0.1;
const X5_LAND = 0.4;
const TOP_TILT = 1.9;
/** S4's crane up the dark rungs (sweep 8: 36-40 px a frame over 2 s): ONE min-jerk move from `lead` s after the 4th
 *  "Climb" to `land` s before the cut to "In the dark"; `rise` m, the aim rising `aim` m more */
const INTO_CRANE = { lead: 0.25, land: 0.05, rise: 2.3, aim: 0.6 };
/** the lens's pitch toward (y above it, flat distance), so a tilt can be eased in angle rather than aim height */
const pitchY = (y0: number, y1: number, flat: number, u: number) => flat * Math.tan(Math.atan2(y0, flat) + (Math.atan2(y1, flat) - Math.atan2(y0, flat)) * u);

// ---------------------------------------------------------------- state
let T: HookTimes;
let P: HookPlan;
let night: Night;
let hero: Ladder;
let echo: Ladder;
let climber: Figure;
let echoClimber: Figure;
/** the company's signs under the hero's and the echo tower's foot platforms (9:16's FOOT_SHOTS) */
const footSigns: CompanySign[] = [];

type Cam = { p: [number, number, number]; tg: [number, number, number]; fov: number; ap: number; focus?: number };

/** 9:16 'list' ("Climb (climb), two-fifty billion", sweep 10, critic 3 #1): from x -4.9 at 10.6 m the frame's right edge
 *  cut the climber in half while "Climb" was sung. In 9:16 it is now the 'step' shot carried on, with no cut: the same
 *  frontal lens, from where 'step' ends (x -2.4, 11.6 m back, 2.1 m up), easing back to `d` m and up by `rise`, so the
 *  whole $250 billion plate AND the ladder with the whole climber are in frame (x -5.7 .. +0.9 m at the ladder). Keep
 *  `x` and `d0` equal to the end of 'step' (a different angle this close to it would read as a jump cut: the first try
 *  jumped 97 px in one frame). Climber or plate cut: raise `d` */
const LIST_P = { x: -2.4, d0: 11.6, d: 12.1, rise: 0.3 };

/** 9:16, THE FOOT IN FRAME (sweep 10, round 7; b-hook HOOK_FOOT; `&hookfoot=0` = the lenses as they were, no sign).
 *  Ladder-local metres: the foot platform is y 0, the roof y -3.6; the company's sign hangs between them (y -2.9 to
 *  -1.6, about 4.6 m wide, centred under the ladder).
 *   echo   the old lens moved `back` m straight back along its line of sight and down to `y` (+ `rise` over the shot)
 *   totem  'step' and 'list' as ONE front-on lens in one slow move: at `x`, `y` (+ `rise`), `d` m out (+ `back`),
 *          aimed at `aimX`, `aimY` (+ `rise`): the PAYOUT column, the ladder, the TOP RUNG? column, the sign under
 *          them and the wet roof, all whole. A plate cut at the left or right edge: raise `d`. More roof: lower `aimY`
 *   x5     the crane starts at `y` and rises `rise` (it was 1.4 and X5_RISE): the frame's lower edge stays on the
 *          foot platform, the arrows chase up the tall frame */
const FOOT_P = {
  echo: { back: 3.0, y: -0.5, rise: 0.4 },
  totem: { x: -1.2, y: 0.5, rise: 0.5, d: 17.0, back: 0.4, aimX: -1.2, aimY: 2.0, fov: 52 },
  x5: { y: 3.9, rise: 0.6 },
};
/** the shots that hold the foot: the company's signs (the hero's and the echo tower's) are lit in these, 9:16 only */
const FOOT_SHOTS = ['echo', 'step', 'list'];

/** S1..S9 by frame time */
function shotId(ft: number) {
  if (ft < T.fifty - FIFTY_LEAD) return 'echo';
  if (ft < T.climb[1]) return 'step';
  if (ft < T.climb[2]) return 'list';
  if (ft < T.climb[3]) return 'trillion';
  if (ft < T.dark0) return 'into';
  if (ft < T.every[0]) return 'dark';
  if (ft < T.and) return 'x5';
  if (ft < T.boom) return 'top';
  if (ft < T.nobody2) return 'black';
  return 'rack';
}

/** the camera for a shot at time t, in the HERO ladder's local metres */
function camera(id: string, t: number, portrait: boolean, end: number): Cam {
  const foot = hookFoot(portrait);
  const W4 = hero.payoutW[3];
  const hw = LADDER.width / 2;
  const plate4x = -(hw + LADDER.plateGap) - W4 / 2;
  const topX = hw + LADDER.plateGap + LADDER.topW / 2;
  switch (id) {
    case 'echo': {
      // from the front left, aimed 40° off the row: the climber steps up on the left, and tower 4 (AI & SONS)
      // in the right background strikes its own rung on "(climb)": the echo
      const e = easeInOutCubic(seg(t, 31.4, T.fifty));
      // (9:16: from further left, 19° off the row line, so the hero and tower 4 both fit the narrow frame)
      const p: [number, number, number] = portrait ? [-10, 1.6 + 0.5 * e, 5] : [-5.2, 1.6 + 0.5 * e, 9.8];
      const d = portrait ? [9.45, 0.9, -3.25] : [7.66, 0.9, -6.43];
      if (foot) {
        const F = FOOT_P.echo;
        const k = F.back / Math.hypot(d[0], d[2]);
        const q: [number, number, number] = [p[0] - d[0] * k, F.y + F.rise * e, p[2] - d[2] * k];
        return { p: q, tg: [q[0] + d[0], q[1] + d[1], q[2] + d[2]], fov: 56, ap: AP.wide };
      }
      return { p, tg: [p[0] + d[0], p[1] + d[1], p[2] + d[2]], fov: portrait ? 56 : 38, ap: AP.wide };
    }
    case 'step': {
      if (foot) return footTotem(t);
      const e = easeInOutCubic(seg(t, 31.4, T.climb[1]));
      return portrait
        ? { p: [-2.4, 1.5 + 0.6 * e, 12.2 - 0.6 * e], tg: [-2.4, 2.7 + 0.6 * e, 0], fov: 52, ap: AP.wide }
        : { p: [-1.1, 1.5 + 0.7 * e, 8.6 - 0.5 * e], tg: [-1.0, 2.2 + 0.7 * e, 0], fov: 36, ap: AP.wide };
    }
    case 'list': {
      if (foot) return footTotem(t);
      const e = smooth(seg(t, T.climb[1], T.climb[2]));
      return portrait
        ? { p: [LIST_P.x, 2.1 + LIST_P.rise * e, LIST_P.d0 + (LIST_P.d - LIST_P.d0) * e], tg: [LIST_P.x, 3.3, 0], fov: 52, ap: AP.wide }
        : { p: [-7.6 + 0.6 * e, 2.3 + 0.3 * e, 6.2 - 0.5 * e], tg: [-2.4, LIST_AIM, 0], fov: 36, ap: AP.mid };
    }
    case 'trillion': {
      // hold still while the number fills, then pull back on "and a quarter" so the ladder enters at the right
      const e = ease(t, T.trillion + TRILLION_PULL.lead, T.climb[3] - TRILLION_PULL.land);
      return portrait
        ? { p: [plate4x + 0.9 * e, 4.05, 9.6 + TRILLION_PULL.back * 0.9 * e], tg: [plate4x + 0.9 * e, 4.12 + 0.6 * e, 0], fov: 50, ap: AP.mid }
        : { p: [plate4x + 0.6 + TRILLION_PULL.side * e, 4.04, 4.9 + TRILLION_PULL.back * e], tg: [plate4x + 0.6 + TRILLION_PULL.side * e, 4.1, 0], fov: 38, ap: AP.mid };
    }
    case 'into': {
      // hold on the step to rung 5, then crane up the dark rungs (their electrodes glowing) as a TOP RUNG? `??`
      // sputters on at each one, to where the ladder vanishes into the cloud on "ends"
      const e = ease(t, T.climb[3] + INTO_CRANE.lead, T.dark0 - INTO_CRANE.land);
      const y = 5.0 + INTO_CRANE.rise * e;
      return portrait
        ? { p: [1.2, y, 9.6 - 0.8 * e], tg: [1.0, y + 1.6 + INTO_CRANE.aim * e, 0], fov: 52, ap: AP.wide }
        : { p: [0.9, y, 7.4 - 0.6 * e], tg: [0.7, y + 1.1 + INTO_CRANE.aim * e, 0], fov: 40, ap: AP.wide };
    }
    case 'x5': {
      // climb with the chaser's head: arrow k sits between plate k and k+1
      const y = (foot ? FOOT_P.x5.y : 1.4) + (foot ? FOOT_P.x5.rise : X5_RISE) * ease(t, T.every[0] - X5_LEAD, T.every[T.every.length - 1] + X5_LAND);
      // (9:16, sweep 9 critic #2: from 9.6 m the column's $ and first digits ran off the left edge, so on "five times
      //  more" it read 250,000,000,000 twice; now X5_P holds every lit number whole, as hook 2's R7 does)
      return portrait
        ? { p: [X5_P.x, y - 0.4, X5_P.d], tg: [X5_P.aimX, y + 0.7, 0], fov: 52, ap: AP.mid }
        : { p: [-4.4, y - 0.35, 5.8], tg: [-2.6, y + 0.4, 0], fov: 42, ap: AP.mid };
    }
    case 'top': {
      // under the climber on rung 5, tilting up the dark ladder into the black
      const e = ease(t, T.and, T.boom);
      return portrait
        ? { p: [0.9, 4.4, 4.6], tg: [0.1, 4.4 + pitchY(3.0, 3.0 + TOP_TILT, 4.6, e), -0.5 * e], fov: 56, ap: AP.wide }
        : { p: [1.1, 4.5, 4.2], tg: [0.1, 4.5 + pitchY(2.3, 2.3 + TOP_TILT, 4.2, e), -0.5 * e], fov: 46, ap: AP.wide };
    }
    case 'black': {
      // the top lit rung's TOP RUNG? plate, from below and to the right: its `??` the only light
      const e = smooth(seg(t, T.boom, T.nobody2));
      const y = 5.04;
      return portrait
        ? { p: [topX + 0.7, y - 0.5, 2.6 - 0.3 * e], tg: [topX - 0.1, y - 0.12, 0], fov: 44, ap: AP.mid }
        : { p: [topX + 1.0, y - 0.45, 2.2 - 0.3 * e], tg: [topX - 0.15, y - 0.13, 0], fov: 36, ap: AP.mid };
    }
    case 'rack': {
      // along the TOP RUNG? column from its outer side, looking up it; focus racks rung to rung, landing on 5 on "top"
      const e = smooth(seg(t, T.nobody2, end + 0.5));
      const pp: [number, number, number] = portrait ? [topX + 3.4, 0.9 + 0.2 * e, 3.4] : [topX + 3.4, 0.8 + 0.2 * e, 2.6];
      const r = smooth(seg(t, T.nobody2 + 0.25, T.top2));
      const q = new THREE.Vector3(topX, 2 + 3 * r, 0.1);
      const focus = q.distanceTo(new THREE.Vector3(...pp));
      return portrait
        ? { p: pp, tg: [topX - 0.4, 4.6, 0], fov: 46, ap: AP.rack, focus }
        : { p: pp, tg: [topX - 0.6, 4.2, 0], fov: 36, ap: AP.rack, focus };
    }
  }
  return { p: [0, 2, 8], tg: [0, 2.5, 0], fov: 40, ap: AP.wide };
}

/** 9:16 'step' and 'list' with the foot in frame (FOOT_P.totem): one lens, one min-jerk move across both shots */
function footTotem(t: number): Cam {
  const F = FOOT_P.totem;
  const e = ease(t, T.fifty - FIFTY_LEAD, T.climb[2]);
  const p: [number, number, number] = [F.x, F.y + F.rise * e, F.d + F.back * e];
  return { p, tg: [F.aimX, F.aimY + F.rise * e, 0], fov: F.fov, ap: AP.wide, focus: Math.hypot(p[2], p[1] - 2.5) };
}

/** what each shot focuses on (world): the subject, not the look-at point */
function focusPoint(id: string, ft: number): THREE.Vector3 {
  const pay = (r: number) => hero.plateFrame(r, 'payout').center;
  switch (id) {
    case 'echo':
      return hero.rungFrame(2).pos;
    case 'step':
      return pay(2).lerp(hero.rungFrame(2).pos, 0.4);
    case 'list':
      return pay(3);
    case 'trillion':
      return pay(4);
    case 'into':
      return hero.plateFrame(INTO_TOPS.length + 5, 'top').center;
    case 'x5':
      return hero.local(-1.05, 3, 0);
    case 'top':
      return hero.rungFrame(6.5).pos;
    case 'black':
      return hero.plateFrame(5, 'top').center;
  }
  return hero.rungFrame(4).pos;
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = hookTimes(ctx, 'hook1');
    P = plan(T);
    night = await Night.create(ctx.cin, { layout: 'row' });
    ctx.group.add(night.group);
    hero = new Ladder({ env: ctx.cin.envMap, seed: 1 });
    echo = new Ladder({ env: ctx.cin.envMap, seed: 2 });
    night.tower(HERO_TOWER).ladderFrame.add(hero.group);
    night.tower(ECHO_TOWER).ladderFrame.add(echo.group);
    climber = new Figure({ role: 'climber', name: SHARED.companies[HERO_CO].name, ladder: hero, seed: 11, light: CLIMBER_LIGHT });
    echoClimber = new Figure({ role: 'climber', name: SHARED.companies[ECHO_CO].name, ladder: echo, seed: 12, poses: ['stop', 'climbL', 'climbR'] });
    ctx.group.add(climber.group, echoClimber.group);
    // the companies' signs at the towers' feet, as the intro hangs them (tower i wears companies[i], seed i)
    footSigns.length = 0;
    for (const i of [HERO_TOWER, ECHO_TOWER]) {
      const c = SHARED.companies[i];
      const s = new CompanySign({ name: c.name, sub: 'sub' in c ? c.sub : undefined, seed: i, light: HOOK_FOOT.sign });
      s.group.visible = false;
      night.tower(i).footFrame.add(s.group);
      footSigns.push(s);
    }
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    // the stomp's kick on each "Climb"
    let k = 0;
    for (const s of T.climb) k += kickAt(t, s, KICK_TAU);
    const sh = dip(k, KICK);
    const dk = darkShot(hero, DARK_RUNG, cin.portrait, T.dark0, T.every[0], T.darks, t, ft);
    if (id === 'dark') {
      cin.shot(dk.shot.pos, dk.shot.target, { fov: dk.shot.fov, focus: dk.shot.focus, aperture: AP.mid });
    } else {
      const c = camera(id, t, cin.portrait, ctx.clock.range('hook1')[1]);
      const pos = hero.local(...c.p).add(sh);
      const tg = hero.local(...c.tg);
      if (tg.y < pos.y) tg.y = pos.y; // the camera rule: never look down
      cin.shot(pos, tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(focusPoint(id, ft)), aperture: c.ap });
    }

    // the ladders
    const st = hookLadder(T, P, ft, 1);
    // the TOP RUNG? plates above the climb sputter on, one per word, up to the cloud ("where the ladder ends")
    const tops = [...(st.top as number[]), ...INTO_TOPS.map((w) => T[w] as number)];
    hero.update(cin, t, { ...st, top: tops, frameT: ft, keepGain: 1.6, standby: STANDBY, payoutGlass: BOOK });
    const es = T.echo;
    echo.update(cin, t, {
      frameT: ft,
      rungs: [-1e9, ...es],
      payout: [-1e9, ...es.slice(0, 3).map((s) => s + 0.9)],
      top: [-1e9, ...es.map((s) => s + 0.25)],
      tags: [-1e9, ...es.map((s) => s + 0.12)],
      dollars: [-1e9, ...es.slice(0, 3).map((s) => s + 1.2)],
      boom: st.boom,
      back: { tBoom: T.boom, tBack: T.nobody2, seed: 5 },
      payoutGlass: BOOK,
    });
    // the climbers: one step per "Climb" (the echo climber on each "(climb)")
    const cl = climbAt(ft, hookSteps(T, P), { from: P.from, settle: 0.7 });
    climber.update(cin, t, { ft, pose: cl.pose, motion: cl.motion, ladder: hero, rung: cl.rung, master: boomBack(ft, T.boom, T.nobody2, 31, cl.rung * BACK.step) });
    contactCheck('hook1/climber', t, () => climber.spheres(), () => hero.contactBoxes(cl.rung - 1, cl.rung + 3));
    const ec = climbAt(ft, es, { from: 1, settle: 0.7 });
    echoClimber.update(cin, t, { ft, pose: ec.pose, motion: ec.motion, ladder: echo, rung: ec.rung, master: boomBack(ft, T.boom, T.nobody2, 37, ec.rung * BACK.step) });

    // the companies' signs: lit where a 9:16 shot holds the foot (FOOT_SHOTS), out of the scene everywhere else
    const footOn = hookFoot(cin.portrait) && FOOT_SHOTS.includes(id);
    for (const s of footSigns) {
      s.group.visible = footOn;
      if (footOn) s.update(ft, { cin });
    }

    // the night: the cloud sits a few rungs above the top lit rung; it closes a notch per "dark" in S5
    let cloudLocal = 5 + 3.2;
    if (id === 'dark') cloudLocal = dk.cloudLocal;
    else if (id === 'into') cloudLocal = INTO_CLOUD;
    else if (ft < T.climb[3]) cloudLocal = hero.topLit({ rungs: st.rungs }, ft) + 3.6;
    night.update(cin, t, { frameT: ft, cloudBase: hero.local(0, cloudLocal, 0).y, blackout: 1 - boomAmbient(ft, T.boom, T.nobody2), haze: HAZE, ...(FAR_SHOTS.includes(id) ? hookFar(cin.portrait) : {}) });

    const g = cin.grade;
    // in the black the eye opens up: only the sputtering `??` is there to see
    g.exposure = GRADE.exposure * (id === 'black' ? BLACK_EXPOSURE : id === 'into' ? INTO_EXPOSURE : 1);
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.vignette = 0.45;
  },
  // the crane into the cloud moves fast: a short shutter keeps the dark glass from smearing into stripes
  shutter: (_ctx, t) => (T && shotId(t) === 'into' ? FAST_SHUTTER : 0.5),
  lyrics: (_ctx, t) => {
    const id = T ? shotId(t) : 'step';
    // high in the black above the ladder; in the black, centred (the chant has stopped by then), until "Nobody
    // knows…" arrives: it comes in high, where the next shot keeps it
    const centred = id === 'black' && !(T && t >= T.nobody2 - NOBODY_ARRIVE);
    return { ...CLIMB, place: centred ? 'mid' : 'high' };
  },
};
export default section;
