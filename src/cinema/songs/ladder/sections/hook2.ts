import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB, NOBODY_ARRIVE } from '../look.ts';
import { SHARED } from '../copy.ts';
import { ldSurface } from '../../../heroes/ld-neon.ts';
import { Ladder, LADDER, boom, boomBack, boomAmbient, BACK, type LadderState } from '../../../heroes/ld-ladder.ts';
import { Figure, climbAt } from '../../../heroes/ld-figures.ts';
import { ease, dip, kickAt } from './cam.ts';
import { Night } from '../../../heroes/ld-night.ts';
import { EnamelPlate, CompanySign, lampOn, signShopReady } from '../../../heroes/ld-signs.ts';
import { sputterCalm, NeonSign, neonFrame } from '../../../heroes/ld-neon.ts';
import { contactCheck } from '../../../kit/contact.ts';
import { hit, smooth, seg, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { hookTimes, type HookTimes } from './b-time.ts';
import { hookLadder, hookSteps, hookFar, hookFoot, HOOK_FOOT, TOP_LAG, type HookPlan } from './b-hook.ts';

/**
 * HOOK 2 (87.89–112.83, builder B): THE RACE. Eight towers along the rooftops (A's row), eight companies, eight
 * ladders climbing in lockstep: every "Climb" strikes the same rung on all eight and every climber steps at once,
 * every number strikes eight identical PAYOUT signs; their bulb borders chase at slightly different speeds (racing).
 * On "nobody knows where the ladder ends" the climb goes past the book's four rungs: rung 5 ($6,250,000,000,000)
 * and rung 6 ($31,250,000,000,000), beside the enamel plate that says so (our arithmetic; the book stops at rung 4).
 * Two "In the dark" lines: the cloud comes down a notch on each "dark". "(boom)" = black; the eight top `??`s
 * sputter in the black one after another, a red line across the city; "Nobody knows": the lights come back and
 * the camera runs along the row of TOP RUNG? signs, all the same `??`. No frame repeats hook 1.
 * Shots (frame-time windows from the sung words, b-time.ts; the camera a little higher on each "Climb"):
 *   R1 row       87.89 → 2nd "Climb"   across the row from its left end: eight rungs strike together on "Climb",
 *                                      eight $50,000,000,000 on "fifty"; the climbers step in lockstep.
 *   R2 pair      → 3rd "Climb"         over tower 4's shoulder to tower 3: two PAYOUT 3s strike $250,000,000,000 together.
 *   R3 file      → 4th "Climb"         a diagonal file from tower 3's PAYOUT 4 down the row: eight $1,250,000,000,000.
 *   R4 past      → "ends" − 0.35       tower 3's plates 5 and 6 front-on with the enamel plate: rung 5 on "Climb",
 *                                      $6,250,000,000,000 on "nobody" (the lamp clicks on), rung 6 on "where",
 *                                      $31,250,000,000,000 on "ladder" (9:16: the enamel and the numbers' leading digits).
 *   R5 tunnel    → "In"                inside tower 3's cage above the climber, looking up the hoops into the cloud.
 *   R6 darkrow   → "Every"             the whole row front-on from far off: eight lit columns, the cloud a notch
 *                                      lower on each of the four "dark"s.
 *   R7 race      → "And"               front-on at tower 3's ×5 arrows chasing up between its PAYOUT column and its
 *                                      ladder a word at a time, the camera climbing with the chaser.
 *   R8 tops      → "(boom)"            low under the row, looking up its eight dark tops into the cloud.
 *   R9 redline   → "Nobody"            black on one frame; the eight top `??`s sputter one by one, a red line in the dark.
 *   R10 qrow     → 112.83              the lights come back; dolly along the row of TOP RUNG? signs, every one `??`.
 * Constants for every shot are at the top of this file; EDIT.md › B has the table.
 */

// ---------------------------------------------------------------- tweakables
/** the eight towers of A's row (0..7 left to right); the close shots are on HERO's ladder (AI CORP., the boss's own) */
const N = 8;
const HERO = 3;
/** the shots that take b-hook's HOOK_FAR (the city's windows under the horizon, the boards' glow in the rain): the
 *  frontal shots on the lit boards, 87.9-99.7 and 'race'. The tunnel, the dark row, the tops and the black keep
 *  their own night */
const FAR_SHOTS = ['row', 'fifty', 'pair', 'file', 'past', 'race'];
const PAIR = 4;
/** R2 (16:9): the aim's height (ladder-local): the near climber whole under the read-along */
const PAIR_AIM = 4.3;
/** R2 9:16 (sweep 9): the lens's x and z and the aim's x (tower PAIR's ladder-local m), fov: PAYOUT 3 whole */
const PAIR_P = { x: 1.4, z: 12.5, aimX: -2.53, fov: 50 };
/** 9:16 'fifty' and 'file' (sweep 10, critic 3 #1: with 'pair' and 'past' they kept the payout plates whole but left
 *  the ladder off the right edge, so for ten seconds of "Climb (climb)" the phone cut had no climber in it). Each
 *  stands back far enough for its whole number AND the ladder with its climber: `x`, `d` = the lens (ladder-local m),
 *  `aimX` = where it looks. PAIR_P (was z 8.2, aimX -3.0) and PAST_P (was x -5.4, d 16.5) were moved for the same
 *  reason. A climber cut by the right edge: raise `d`; a number cut at the left: lower `aimX` and `x` together */
const FIFTY_P = { x: -4.6, d: 12.6, aimX: -2.6 };
const FILE_P = { x: -5.0, d: 14.0, aimX: -2.8 };
/** R4 9:16 (sweep 9): the lens's x, height and distance, how far up it aims: the enamel and plates 5-6 whole */
const PAST_P = { x: -4.55, y: 4.0, d: 19.7, up: 0.7 };
/** 9:16, THE FOOT IN FRAME (sweep 10, round 7; b-hook HOOK_FOOT; `&hookfoot=0` = the lenses as they were, no signs).
 *  Ladder-local metres of the shot's tower: the foot platform is y 0, the roof y -3.6; the company's sign hangs between
 *  them (y -2.9 to -1.6, 3.5 to 4.6 m wide, centred under the ladder).
 *  The foot in frame (the sign, the wet roof and both columns of plates whole; the signs are lit in these, FOOT_SHOTS):
 *   row    the old lens moved `back` m straight back along its line of sight and down to `y`
 *   fifty  tower 2 front-on: the lens at `x` (+ 0.3 over the shot), `y`, `d` m out, aimed at `aimX`, `aimY`
 *   pair   tower 4 from its right front: the same numbers (the lens slides -0.4, rises 0.2)
 *   past   tower 3 front-on from far enough for the enamel plate at the left and the TOP RUNG? column at the right
 *          (the lens rises 0.4; `d` 21.8 m is 2 m inside the roof's south edge: wider needs more `fov`, not more `d`)
 *          A plate cut at the left or right edge: raise `d`. More roof: lower `aimY`
 *  The foot left out (the frame's lower edge on the foot platform, the dark rungs going up above):
 *   file   the old lens and aim `up` m higher
 *   race   the crane starts at `y` and rises `rise` (it was 1.6 and RACE_RISE) */
const FOOT_P = {
  row: { back: 5.0, y: -0.9 },
  fifty: { x: -1.6, y: 0.5, d: 17.0, aimX: -1.0, aimY: 2.0, fov: 52 },
  pair: { x: 1.5, y: 0.8, d: 17.5, aimX: -1.1, aimY: 2.5, fov: 52 },
  file: { up: 1.4 },
  past: { x: -3.0, y: 0.6, d: 21.8, aimX: -3.0, aimY: 2.4, fov: 56 },
  race: { y: 4.0, rise: 0.6 },
};
/** the shots that hold the foot: the eight companies' signs are lit in these, 9:16 only */
const FOOT_SHOTS = ['row', 'fifty', 'pair', 'past'];
/** hook 2's plan: every ladder starts on rung 1 (PAYOUT 1 lit); 2–4 on the numbers, 5 on "nobody", 6 on "ladder" */
const plan = (T: HookTimes): HookPlan => ({
  from: 1,
  payout: [-1e9, T.fifty, T.twoFifty, T.trillion, T.nobody, T.ladder],
  extra: [T.where],
});
/** the bulb borders race: chase speed per tower (bulbs per second) */
const CHASE = (i: number) => 6.4 + ((i * 5) % 7) * 0.45;
/** the enamel plate (our arithmetic) on the hero's tower: its centre (ladder-local m) and size; lamp on at "nobody" */
const ENAMEL = { x: -7.9, y: 5.5, w: 2.9, h: 1.45 };
/** the length of its arms in to the plates (m) */
const ENAMEL_ARM = 1.2;
/** the cut into the cage (looking up into the cloud) comes this long before "ends" */
const TUNNEL_LEAD = 0.35;
/** the eight `??`s' brightness in the black (ld-ladder keepGain) */
const KEEP_GAIN = 2.2;
/** the cut from the wide row to the close PAYOUT 2 comes this long before "fifty" */
const FIFTY_LEAD = 0.14;
/** 9:16 'qrow', the lights back on "Nobody knows which one's the top one" (110.48-112.83; round 4): the lens in front
 *  of tower 4 (ladder-local metres: `x` to the right of the ladder, sliding `dx` over the shot, `y` its height, `z` out
 *  in front), aimed at `aim`, `fov` its vertical angle. `&qrowp=0`: the old look down the row from tower 5 */
const QROW_P = { x: 3.4, dx: -0.4, y: 4.9, z: 10.5, aim: [1.5, 6.4, 0] as V3, fov: 48 };
const qrowNear = () => !(typeof location !== 'undefined' && location.search.includes('qrowp=0'));
/** 16:9: where hook 2's first line hangs (0..1 of the frame's width; 0.5 = centred, as every other line of the hook):
 *  left of the climber on the ladder, who stands at about 0.68 in 'fifty' (round 4) */
const FIFTY_LYRIC_X = 0.36;
/** 16:9 'race' (103.9-106.3): the card's centre and its widest text, as fractions of the frame's width: over the
 *  ladder's rungs, right of the payout board's numbers and of the x5 chevrons (round 4) */
const RACE_LYRIC_L = { x: 0.8, width: 0.3 };
/** the eight `??`s in the black start sputtering this far apart, left to right (s) */
const REDLINE_STEP = 0.22;
/** R9 in 16:9 (sweep 8: the plates' own `??`s are 33 cm tall, so past the second tower they were red specks, turned edge-on
 *  to the lens). Everything is black, so nothing gives the scale away: it is its own sign, one big `??` per ladder along the
 *  row's line, turned to the lens, so the whole line reads and doubles in the wet roof. `at` where each stands across the
 *  frame (-1 left .. 1 right; even steps, or the far ones pile up); `size` its height as a fraction of the frame's; `y`, `z`
 *  (world) the line; `lens`, `aim`, `fov` world; `gain` + `gainStep` × k how far over a plate's sputter they burn */
const REDLINE = { at: [-0.8, -0.36, 0.02, 0.33, 0.59, 0.82], size: [0.085, 0.07, 0.058, 0.049, 0.042, 0.036], y: 5.5, z: -6, lens: [-33, 1.7, 17], aim: [4, 2.4, -6], fov: 26, gain: 0.9, gainStep: 0.5 };
/** grade: hotter than hook 1 (the chant climbs in pitch) */
const GRADE = { exposure: 1.04, bloom: 0.56, bloomRadius: 0.88, halation: 0.36, saturation: 1.08, contrast: 1.09 };
/** the book's priced rungs: PAYOUT numerals above them (our arithmetic) appear only as they strike */
const BOOK = 4;
/** the shutter (fraction of a frame) for the fast rise up the cage */
const FAST_SHUTTER = 0.25;
/** the dark rungs' electrode embers (ld-ladder standby): every ladder visibly going on up into the cloud */
const STANDBY = 0.85;
/** exposure multiplier in the blackout (only the `??` is lit, so this lifts it alone) */
const BLACK_EXPOSURE = 1.6;
/** the haze between the signs (ld-night multiplier): lower than the night's default so the numerals stay crisp */
const HAZE = 0.55;
const AP = { wide: 0.04, mid: 0.05, tight: 0.06 };
/** the camera kick on each "Climb" (m) and its decay (s) */
const KICK = 0.03;
const KICK_TAU = 0.16;
/** the calm pass (2026-10-23): R7 cranes RACE_RISE m in ONE min-jerk move across the six words (it climbed a step
 *  per word); R5's rise inside the cage (m) is TUNNEL_RISE (was 2.2: the hoops flashed past in a whip); R8's tilt
 *  is eased in angle */
const RACE_RISE = 2.4;
/** R6 darkrow (sweep 7, rebuilt): the camera stands `x` m right of tower `near`'s ladder, `z` m in front, at rung
 *  height `y`, aimed `ang`° off the row line toward its left end at height `aimY` (ladder-local of `near`), and pushes
 *  `push` m along that line from the first "dark" to past "Every"; focus on the next tower's rung 6 */
const DARKROW = {
  near: 5,
  push: 1.6,
  haze: 0.85,
  glow: 1.9,
  ap: 0.02,
  l: { x: 9, y: 4.2, z: 10, ang: 30, aimY: 7.5, fov: 36 },
  // (9:16 can't hold the near tower and the row from the side: from further along the row and nearer its line, the
  //  columns stack up in depth, tower 5's ladder and climber at the right)
  p: { x: 11, y: 3.6, z: 7.5, ang: 22, aimY: 7.8, fov: 62 },
};
const TUNNEL_RISE = 1.0;
/** R8 tops (sweep 7): under the row, the lens's pitch eased from `a0` to `a1` m up at 16 m; the cloud lid over the
 *  row lit from below (ld-night `cloudLit`) so the lattices and dark rungs stand black against the ceiling they race
 *  into (it was mostly dark steel on black). 9:16 can't hold the gap between two towers (it was near-black): low at
 *  tower 3's TOP RUNG? side, looking up its red column, the ladder and the climber at rung 6 into the lid */
/** R5: up the cage's hoops toward a lit lid (sweep 8: lattice on black, abstract for its one second; now the hoops and the
 *  dark rungs stand against the glow they're climbing into) */
const TUNNEL_LID = 3.4;
/** R5's lens: height up the ladder, how far out, how far up it aims, fov */
const TUNNEL = { y: 3.6, z: 5.0, pz: 5.8, up: 5.4, fov: 52, pfov: 62 };
const TOPS = { lid: 4.0, a0: 6, a1: 14, p: { x: 4.4, y: 1.3, z: 6.8, aimX: 0.4, aimY0: 7.0, aimY1: 9.8, fov: 62 } };

// ---------------------------------------------------------------- state
let T: HookTimes;
let P: HookPlan;
let night: Night;
const ladders: Ladder[] = [];
const climbers: Figure[] = [];
let enamel: EnamelPlate;
/** the eight companies' signs under the foot platforms (9:16's FOOT_SHOTS) */
const footSigns: CompanySign[] = [];
const enamelArms: THREE.Mesh[] = [];

type V3 = [number, number, number];
interface Cam {
  pos: THREE.Vector3;
  tg: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}

function shotId(ft: number) {
  if (ft < T.fifty - FIFTY_LEAD) return 'row';
  if (ft < T.climb[1]) return 'fifty';
  if (ft < T.climb[2]) return 'pair';
  if (ft < T.climb[3]) return 'file';
  if (ft < T.ends - TUNNEL_LEAD) return 'past';
  if (ft < T.dark0) return 'tunnel';
  if (ft < T.every[0]) return 'darkrow';
  if (ft < T.and) return 'race';
  if (ft < T.boom) return 'tops';
  if (ft < T.nobody2) return 'redline';
  return 'qrow';
}

/** a world point from tower i's ladder-local metres */
const L = (i: number, p: V3) => ladders[i].local(p[0], p[1], p[2]);

function camera(id: string, t: number, portrait: boolean): Cam {
  const foot = hookFoot(portrait);
  const hw = LADDER.width / 2;
  const topX = hw + LADDER.plateGap + LADDER.topW / 2;
  switch (id) {
    case 'row': {
      // from the front left of the row, rung-2 height: the file of towers, eight rungs striking together on "Climb"
      const e = easeInOutCubic(seg(t, 87.7, T.fifty));
      // (aimed 28° off the row line from tower 2's front left: towers 2…6 receding to the right)
      if (foot) {
        const F = FOOT_P.row;
        const d: V3 = [7.0, 1.3, -8.6];
        const k = F.back / Math.hypot(d[0], d[2]);
        const q: V3 = [-5.6 + 0.6 * e - d[0] * k, F.y + 0.3 * e, 6.2 - d[2] * k];
        return { pos: L(2, q), tg: L(2, [q[0] + d[0], q[1] + d[1], q[2] + d[2]]), fov: 54, ap: AP.wide };
      }
      return portrait
        ? { pos: L(2, [-5.6 + 0.6 * e, 1.6 + 0.3 * e, 6.2]), tg: L(2, [1.4 + 0.6 * e, 2.9 + 0.3 * e, -2.4]), fov: 54, ap: AP.wide }
        : { pos: L(2, [-8 + 0.8 * e, 1.85 + 0.3 * e, 8]), tg: L(2, [-8 + 0.8 * e + 8.83, 2.5 + 0.3 * e, 8 - 4.69]), fov: 38, ap: AP.wide };
    }
    case 'fifty': {
      // close and three-quarter on tower 2's PAYOUT 2, towers 3's and 4's the same number receding behind it
      const e = smooth(seg(t, T.fifty - FIFTY_LEAD, T.climb[1]));
      if (foot) {
        const F = FOOT_P.fifty;
        return { pos: L(2, [F.x + 0.3 * e, F.y, F.d]), tg: L(2, [F.aimX, F.aimY, 0]), fov: F.fov, ap: AP.mid };
      }
      return portrait
        ? { pos: L(2, [FIFTY_P.x + 0.3 * e, 1.9, FIFTY_P.d]), tg: L(2, [FIFTY_P.aimX, 2.4, 0]), fov: 50, ap: AP.mid }
        : { pos: L(2, [-6.9 + 0.4 * e, 1.85, 3.9]), tg: L(2, [0.4, 2.1, -2.4]), fov: 38, ap: AP.tight };
    }
    case 'pair': {
      // from tower 4's right front, past its ladder: its PAYOUT 3 big and tower 3's the same number beyond it
      const e = smooth(seg(t, T.climb[1], T.climb[2]));
      // (9:16, sweep 9 critic #2: aimed at −7.5 the plate's inner end was off the right edge, so it read $250,000,000
      //  while the song sang two-fifty billion; PAIR_P aims at the plate and stands back so the whole number is in)
      if (foot) {
        const F = FOOT_P.pair;
        return { pos: L(PAIR, [F.x - 0.4 * e, F.y + 0.2 * e, F.d]), tg: L(PAIR, [F.aimX, F.aimY + 0.2 * e, 0]), fov: F.fov, ap: AP.mid };
      }
      return portrait
        ? { pos: L(PAIR, [PAIR_P.x - 0.4 * e, 2.75 + 0.2 * e, PAIR_P.z]), tg: L(PAIR, [PAIR_P.aimX, 3.2, 0]), fov: PAIR_P.fov, ap: AP.mid }
        : { pos: L(PAIR, [2.2 - 0.5 * e, 2.8 + 0.2 * e, 6.6]), tg: L(PAIR, [-8.5, PAIR_AIM, -3.0]), fov: 44, ap: AP.mid };
    }
    case 'file': {
      // a diagonal file: tower 3's PAYOUT 4 big at the left, the other ladders receding to the right
      const e = smooth(seg(t, T.climb[2], T.climb[3]));
      const up = foot ? FOOT_P.file.up : 0;
      return portrait
        ? { pos: L(HERO, [FILE_P.x + 0.3 * e, 3.9 + up + 0.15 * e, FILE_P.d]), tg: L(HERO, [FILE_P.aimX, 4.4 + up, 0]), fov: 50, ap: AP.mid }
        : { pos: L(HERO, [-8.3 + 0.5 * e, 3.85 + 0.15 * e, 4.0]), tg: L(HERO, [0.6, 4.2, -2.8]), fov: 40, ap: AP.mid };
    }
    case 'past': {
      // tower 3's plates 5 and 6 front-on, the enamel plate at their outer end; a crane from rung 5 toward 6
      const e = easeInOutCubic(seg(t, T.climb[3], T.ladder));
      const cx = -5.0;
      // (9:16, sweep 9 critic #2: centred on the enamel at 10.8 m, only "$1,250", "$250", "$50" of each number were in
      //  frame; PAST_P stands back far enough for the enamel and every number whole)
      if (foot) {
        const F = FOOT_P.past;
        return { pos: L(HERO, [F.x, F.y + 0.4 * e, F.d]), tg: L(HERO, [F.aimX, F.aimY + 0.4 * e, 0]), fov: F.fov, ap: AP.mid };
      }
      return portrait
        ? { pos: L(HERO, [PAST_P.x, PAST_P.y + 0.4 * e, PAST_P.d]), tg: L(HERO, [PAST_P.x, PAST_P.y + PAST_P.up + 0.4 * e, 0]), fov: 52, ap: AP.mid }
        : { pos: L(HERO, [cx, 4.95 + 0.6 * e, 7.6]), tg: L(HERO, [cx, 5.35 + 0.6 * e, 0]), fov: 40, ap: AP.mid };
    }
    case 'tunnel': {
      // under the climber in front of his ladder, looking up him and the dark rungs into the cloud, rising a little
      // (sweep 8: it was from inside the cage, a tangle of lattice and hoops that read as nothing for its one second)
      const e = ease(t, T.ends - TUNNEL_LEAD, T.dark0 - 0.05);
      const y = TUNNEL.y + TUNNEL_RISE * e;
      return portrait
        ? { pos: L(HERO, [0.3, y, TUNNEL.pz]), tg: L(HERO, [0.0, y + TUNNEL.up, -0.5]), fov: TUNNEL.pfov, ap: 0.012 }
        : { pos: L(HERO, [0.45, y, TUNNEL.z]), tg: L(HERO, [0.0, y + TUNNEL.up, -0.5]), fov: TUNNEL.fov, ap: 0.012 };
    }
    case 'darkrow': {
      // from the front right of tower 5, low (rung 4) and looking a little up, along the whole row: tower 5's red
      // `??`s, its ladder and its gold column near at the right, then 4, 3, 2… each one's red, blue and gold
      // receding into the rain and haze to the left, every column's top swallowed by the same glowing cloud lid,
      // which comes down a notch on each "dark". One slow push along the row (sweep 7: it was the row front-on
      // from 62 m, a thin band of small lights under black, the plainest frame in the film)
      const D = portrait ? DARKROW.p : DARKROW.l;
      const e = ease(t, T.dark0, T.every[0] + 0.3);
      const a = (D.ang * Math.PI) / 180;
      const dir = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a));
      const pos = L(DARKROW.near, [D.x, D.y, D.z]).addScaledVector(dir, DARKROW.push * e);
      const tg = pos.clone().addScaledVector(dir, 30);
      tg.y = L(DARKROW.near, [0, D.aimY, 0]).y;
      return { pos, tg, fov: D.fov, ap: DARKROW.ap, focus: pos.distanceTo(L(DARKROW.near - 1, [0, 6, 0])) };
    }
    case 'race': {
      // front-on at tower 3's ×5 arrows (its PAYOUT column at the left, the ladder at the right), climbing with the chaser
      const y = (foot ? FOOT_P.race.y : 1.6) + (foot ? FOOT_P.race.rise : RACE_RISE) * ease(t, T.every[0] - 0.1, T.every[T.every.length - 1] + 0.4);
      return portrait
        ? { pos: L(HERO, [-3.4, y - 0.5, 11]), tg: L(HERO, [-3.4, y + 0.6, 0]), fov: 52, ap: AP.mid }
        : { pos: L(HERO, [-1.1, y - 0.45, 6.6]), tg: L(HERO, [-2.3, y + 0.45, 0]), fov: 40, ap: AP.mid };
    }
    case 'tops': {
      // low under the row, looking up its dark tops into the cloud (a slow tilt up toward "(boom)")
      const e = ease(t, T.and, T.boom);
      if (portrait) {
        const P = TOPS.p;
        const flat = Math.hypot(P.x - P.aimX, P.z);
        const a = Math.atan2(P.aimY0 - P.y, flat) + (Math.atan2(P.aimY1 - P.y, flat) - Math.atan2(P.aimY0 - P.y, flat)) * e;
        return { pos: L(HERO, [P.x, P.y, P.z]), tg: L(HERO, [P.aimX, P.y + flat * Math.tan(a), 0]), fov: P.fov, ap: 0.03 };
      }
      const pos = L(HERO, [8, 1.0, 14]);
      // (the lens's pitch eased evenly from aiming a0 m up to a1 m up at 16 m)
      const tg = L(HERO, [8, 1.0 + 16 * Math.tan(Math.atan2(TOPS.a0, 16) + (Math.atan2(TOPS.a1, 16) - Math.atan2(TOPS.a0, 16)) * e), -2]);
      return { pos, tg, fov: 56, ap: 0.03 };
    }
    case 'redline': {
      // from the front left, down the row at the top lit rung's height: the eight TOP RUNG? signs in a receding line
      // (aimed 24° off the row: tower 2's `??` near at the left, 3, 4, 5… converging to the right)
      // (9:16 can't hold a line 112 m long: close and a little from below-left on tower 2's `??`, the first to try,
      //  big in the tall black frame, its red on the wet steel)
      return portrait
        ? { pos: L(2, [topX - 1.3, 5.25, 2.5]), tg: L(2, [topX + 0.1, 6.0, 0]), fov: 50, ap: 0.03 }
        : { pos: new THREE.Vector3(...REDLINE.lens), tg: new THREE.Vector3(...REDLINE.aim), fov: REDLINE.fov, ap: 0.004 };
    }
    case 'qrow': {
      // the lights back: dolly right to left along the row of TOP RUNG? signs (rung 6), every one `??`
      const e = smooth(seg(t, T.nobody2, T.end + 0.3));
      const x = lerp(6.4, 4.4, e);
      const pos = L(5, [x, 5.65, 4.4]);
      const tg = L(3, [topX, 6.15, -1.5]);
      // 9:16 (QROW_P, round 4): the narrow frame, looking down the row, held a small soft cluster of far boards with the
      // near ladder and its climber out of it; it stands in front of tower 4 now, on the board, the ladder, the climber
      // and the `??` column the line is about (the sign the lens focuses on)
      if (portrait && qrowNear()) return { pos: L(4, [QROW_P.x + QROW_P.dx * e, QROW_P.y, QROW_P.z]), tg: L(4, QROW_P.aim), fov: QROW_P.fov, ap: AP.tight };
      return portrait ? { pos: L(5, [x, 5.65, 5.6]), tg, fov: 40, ap: AP.tight } : { pos, tg, fov: 34, ap: AP.tight };
    }
  }
  return { pos: L(HERO, [0, 3, 10]), tg: L(HERO, [0, 4, 0]), fov: 40, ap: AP.wide };
}

/** what each shot focuses on (world): the subject, not the look-at point */
function focusPoint(id: string, ft: number, _portrait = false): THREE.Vector3 {
  const pay = (i: number, r: number) => ladders[i].plateFrame(r, 'payout').center;
  const top = (i: number, r: number) => ladders[i].plateFrame(r, 'top').center;
  switch (id) {
    case 'row':
      return L(2, [0, 2.2, 0.1]);
    case 'fifty':
      return pay(2, 2);
    case 'pair':
      return pay(PAIR, 3);
    case 'file':
      return pay(HERO, 4);
    case 'past':
      return ft < T.where ? pay(HERO, 5) : pay(HERO, 5).lerp(pay(HERO, 6), 0.5);
    case 'tunnel':
      return L(HERO, [0, 11, 0.3]);
    case 'darkrow':
      return L(3, [8, 6, 0]);
    case 'race':
      return L(HERO, [-1.05, 1.6 + 2.5, 0]);
    case 'tops':
      return _portrait ? L(HERO, [0, 6.5, 0]) : L(HERO, [8, 6, -2]);
    case 'redline':
      return top(2, 6);
    case 'qrow':
      return top(4, 6);
  }
  return L(HERO, [0, 4, 0]);
}

/** R9's line (16:9): one `??` per ladder (REDLINE) and its tubes */
let redLine: NeonSign;
const redLineIds: number[][] = [];
function buildRedLine(group: THREE.Group) {
  redLine = new NeonSign({ minPx: 1.2 });
  const up = new THREE.Vector3(0, 1, 0);
  const [lx, , lz] = REDLINE.lens;
  const aimA = Math.atan2(lz - REDLINE.aim[2], REDLINE.aim[0] - lx);
  const tanH = Math.tan(THREE.MathUtils.degToRad(REDLINE.fov / 2));
  REDLINE.at.forEach((a, k) => {
    // where the ray through `a` across the 16:9 frame meets the row's line
    const ang = aimA - Math.atan(a * tanH * (16 / 9));
    const dz = lz - REDLINE.z;
    const c = new THREE.Vector3(lx + dz / Math.tan(ang), REDLINE.y, REDLINE.z);
    const d = dz / Math.sin(ang);
    const cap = REDLINE.size[k] * 2 * d * tanH;
    const right = new THREE.Vector3().crossVectors(up, new THREE.Vector3(lx - c.x, 0, lz - c.z).normalize()).normalize();
    const q = redLine.text(SHARED.plates.unknown, {
      id: `ladder/hook2/redline-${k}`,
      frame: neonFrame(c, right, up),
      box: { w: cap * 2.6, h: cap * 1.2 },
      maxCap: cap,
      padding: 0.01,
      gas: 'danger',
      radius: 0.02 + 0.016 * cap,
      mount: 0.05,
    });
    redLineIds.push(q.tubes);
  });
  redLine.build();
  group.add(redLine.group);
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = hookTimes(ctx, 'hook2');
    P = plan(T);
    night = await Night.create(ctx.cin, { layout: 'row' });
    ctx.group.add(night.group);
    await signShopReady();
    buildRedLine(ctx.group);
    ladders.length = 0;
    climbers.length = 0;
    for (let i = 0; i < N; i++) {
      const far = i === 0 || i === 7;
      const l = new Ladder({ env: ctx.cin.envMap, seed: 20 + i, tags: !far, plates: 7, rungs: 13 });
      night.tower(i).ladderFrame.add(l.group);
      ladders.push(l);
      const f = new Figure({ role: 'climber', name: SHARED.companies[i].name, ladder: l, seed: 40 + i, poses: ['stop', 'climbL', 'climbR'], light: i === HERO ? 2.4 : 1.4 });
      ctx.group.add(f.group);
      climbers.push(f);
    }
    // the companies' signs at the towers' feet, as the intro hangs them (tower i wears companies[i], seed i)
    footSigns.length = 0;
    for (let i = 0; i < N; i++) {
      const c = SHARED.companies[i];
      const s = new CompanySign({ name: c.name, sub: 'sub' in c ? c.sub : undefined, seed: i, light: HOOK_FOOT.sign });
      s.group.visible = false;
      night.tower(i).footFrame.add(s.group);
      footSigns.push(s);
    }
    enamel = await EnamelPlate.create({
      id: 'ladder/hook2/extrapolation',
      style: 'caption',
      lines: [SHARED.plates.extrapolation],
      width: ENAMEL.w,
      height: ENAMEL.h,
      seed: 7,
      maxLines: 4, // (it's on screen for under 2 s: at 2 lines the words were a third of the plate's height)
      env: ctx.cin.envMap,
    });
    enamel.group.position.set(ENAMEL.x, ENAMEL.y, 0.12);
    ladders[HERO].group.add(enamel.group);
    // its arms in to the PAYOUT plates (sweep 8: it hung in the air off their end)
    {
      const steel = ldSurface({ color: '#191a1d', rough: 0.45, metal: 0.5, wet: 0.5 });
      for (const dy of [0.5, -0.5]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(ENAMEL_ARM, 0.05, 0.05), steel);
        arm.position.set(ENAMEL.x + ENAMEL.w / 2 + ENAMEL_ARM / 2 - 0.05, ENAMEL.y + dy, 0.08);
        ladders[HERO].group.add(arm);
        enamelArms.push(arm);
      }
    }
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    const c = camera(id, t, cin.portrait);
    let k = 0;
    for (const s of T.climb) k += kickAt(t, s, KICK_TAU);
    const pos = c.pos.clone().add(dip(k, KICK));
    const tg = c.tg.clone();
    if (tg.y < pos.y) tg.y = pos.y; // the camera rule: never look down
    cin.shot(pos, tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(focusPoint(id, ft, cin.portrait)), aperture: c.ap });

    // eight ladders in lockstep; the eight top `??`s sputter one after another in the black
    const st = hookLadder(T, P, ft, 2);
    const steps = hookSteps(T, P);
    const topRung = P.from + steps.length;
    for (let i = 0; i < N; i++) {
      // the top `??` keeps sputtering in the black: 9:16's close shot on tower 2's; 16:9's line is its own sign (below)
      const s: LadderState = { ...st, frameT: ft, chaseRate: CHASE(i), keep: cin.portrait && i === 2 && ft >= st.keepAt ? topRung : -1, keepGain: KEEP_GAIN, standby: STANDBY, payoutGlass: BOOK, boom: boom(ft, T.boom, T.nobody2, 2 + i), back: { tBoom: T.boom, tBack: T.nobody2, seed: 2 + i } };
      ladders[i].update(cin, t, s);
      const cl = climbAt(ft, steps, { from: P.from, settle: 0.7 });
      climbers[i].update(cin, t, { ft, pose: cl.pose, motion: cl.motion, ladder: ladders[i], rung: cl.rung, master: boomBack(ft, T.boom, T.nobody2, 40 + i, cl.rung * BACK.step) });
      if (i === HERO) contactCheck('hook2/climber', t, () => climbers[i].spheres(), () => ladders[i].contactBoxes(cl.rung - 1, cl.rung + 3));
    }
    // R9's red line: one by one, left to right, each on its own failing sputter
    redLine.group.visible = !cin.portrait && id === 'redline';
    if (redLine.group.visible) {
      redLineIds.forEach((ids, k) => redLine.set(ids, ft >= st.keepAt + k * REDLINE_STEP ? sputterCalm(ft, 31 + k * 7.31) * (REDLINE.gain + REDLINE.gainStep * k) : 0));
      redLine.update(cin, {});
    }
    // R7 'race' (16:9): the lens's left edge cut the enamel plate in half ("5 AGAIN / C; THE / UNG 4)", sweep 10,
    // critic 3 #6), so the plate and its arms are out of that shot (9:16 never had them in frame)
    enamel.group.visible = id !== 'race';
    for (const arm of enamelArms) arm.visible = id !== 'race';
    enamel.update(t, { lamp: lampOn(ft, T.nobody - 0.05), level: boomBack(ft, T.boom, T.nobody2, 77, BACK.ambient * 0.5) });

    // the companies' signs: lit where a 9:16 shot holds the foot (FOOT_SHOTS), out of the scene everywhere else
    const footOn = hookFoot(cin.portrait) && FOOT_SHOTS.includes(id);
    for (const s of footSigns) {
      s.group.visible = footOn;
      if (footOn) s.update(ft, { cin });
    }

    // the cloud sits a few rungs above the top lit rung; it comes down a notch on each "dark"
    const lit = ladders[HERO].topLit({ rungs: st.rungs }, ft);
    let cloud = Math.max(4, lit) + 3.4;
    if (ft >= T.dark0 && ft < T.and) {
      let n = 0;
      for (const d of T.darks) if (ft >= d) n++;
      cloud = 6 + 3.0 - n * 0.55;
    }
    // (R6: more haze and the city's glow up, so the row fades into the rain with distance and the cloud's underside
    //  reads as a lid over every column, coming down on each "dark")
    const dr = id === 'darkrow';
    night.update(cin, t, { frameT: ft, cloudBase: ladders[HERO].local(0, cloud, 0).y, blackout: 1 - boomAmbient(ft, T.boom, T.nobody2), haze: dr ? DARKROW.haze : HAZE, glow: dr ? DARKROW.glow : 1, cloudLit: id === 'tops' ? TOPS.lid : id === 'tunnel' ? TUNNEL_LID : 1, ...(FAR_SHOTS.includes(id) ? hookFar(cin.portrait) : {}) });

    const g = cin.grade;
    // in the black the eye opens up: only the sputtering `??` is there to see
    g.exposure = GRADE.exposure * (id === 'redline' ? BLACK_EXPOSURE : 1);
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.vignette = 0.45;
    void TOP_LAG;
    void sputterCalm;
  },
  // the rise up the cage moves fast: a short shutter keeps the hoops and dark glass from smearing
  shutter: (_ctx, t) => (T && (shotId(t) === 'tunnel' || shotId(t) === 'race') ? FAST_SHUTTER : 0.5),
  lyrics: (_ctx, t) => {
    const id = T ? shotId(t) : 'row';
    // in the black the line sits mid in 16:9, high in 9:16 (clear of the red line of `??`s), until "Nobody knows…"
    // arrives: it comes in high, where the next shot keeps it
    const centred = id === 'redline' && !_ctx.cin.portrait && !(T && t >= T.nobody2 - NOBODY_ARRIVE);
    // 16:9, "Climb (climb), fifty billion" (87.84-90.94, 'row' then 'fifty'): the card to the left of centre for the
    // whole line (FIFTY_LYRIC_X), over the board's dark top row: centred, its right end lay on the climber's head and
    // raised arms in 'fifty' (sweep 10, round 4)
    if (!_ctx.cin.portrait && (id === 'row' || id === 'fifty')) return { ...CLIMB, place: 'high', x: FIFTY_LYRIC_X };
    // 16:9 'race', "Every rung pays five times more": over the ladder at the right, two rows (RACE_LYRIC_L): centred, the
    // card covered the middle of the $6,250,000,000,000 row, a number the line is about (round 4, critic 4 #10)
    if (!_ctx.cin.portrait && id === 'race') return { ...CLIMB, place: 'high', ...RACE_LYRIC_L };
    return { ...CLIMB, place: centred ? 'mid' : 'high' };
  },
};
export default section;
