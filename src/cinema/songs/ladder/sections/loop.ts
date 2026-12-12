import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { ease, dip, kickAt } from './cam.ts';
import { SHARED } from '../copy.ts';
import { Night } from '../../../heroes/ld-night.ts';
import { Ladder, darkShot, framings, DARK_CLOUD, type LadderState } from '../../../heroes/ld-ladder.ts';
import { Figure, climbAt } from '../../../heroes/ld-figures.ts';
import { NeonSign, neonFrame, strike, unstrike, ldSurface } from '../../../heroes/ld-neon.ts';
import { EnamelPlate, ChaserBorder, signShopReady } from '../../../heroes/ld-signs.ts';
import { hit, seg, easeInOutCubic, hash } from '../../../kit/anim.ts';
import { TOP_LAG, TAG_LAG, DOLLAR_LAG } from './b-hook.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { checkClimber } from './c-row.ts';

/**
 * LOOP (≈124.80–137.22, builder D): ONE MORE RUNG. The narrator raps (`lead`). Back on hook 1's ladder (the same
 * company's tower in A's row, B's ladder with hook 1's seed, the same climber), one rung on:
 *   J  jackpot   loopOn → "Then"   "Maybe the next rung's fine": the climber still on rung 5, whose PAYOUT was dark
 *                                  in hook 1; on "fine" it strikes ($6,250,000,000,000: our arithmetic, the enamel
 *                                  plate says so, in frame through the loop): nothing explodes. On "somebody" a gold
 *                                  neon `Rich!` blinks on over this one climber (somebody, not everyone); on "rich"
 *                                  the jackpot: the bulbs race, gold coins pour past the lens. On the beat before
 *                                  "Then" he steps up to rung 6.
 *   D  dark      "Then" → "One"    "Then we're right back here, same dark, same pitch": hook 1's "In the dark" frame
 *                                  BY CONSTRUCTION (ld-ladder's darkShot, rung 6 instead of 5): the same composition,
 *                                  light and rain, PAYOUT 5 lit at the lower left, rung 6's dark, the dark rungs
 *                                  above into cloud, the cloud closing a notch on "dark" and on "pitch".
 *   C  cycles    "One" ×4 → end    "One more rung." four times: four IDENTICAL cycles, like a sign's animation loop.
 *                                  Each: on "One" the next rung strikes and he steps up; on "more" the PAYOUT he
 *                                  just left strikes its number (×5 again: $31.25T, $156.25T, $781.25T, $3.9
 *                                  quadrillion; the sign grows longer each time); on "rung" the new rung's `??`
 *                                  sputters; then the camera cranes exactly one rung, landing on the same frame
 *                                  one rung higher, with the cloud the same distance above. Only the number grows.
 * Every on-screen word: copy.ts (SHARED.loop.rich, SHARED.plates.extrapolation, SHARED.rungs). EDIT.md › D.
 */

// ---------------------------------------------------------------- tweakables
/** hook 1's tower in A's row, and the ladder's and climber's seeds (hook1.ts: the SAME ladder); the film-wide rule:
 *  row tower i wears SHARED.companies[i] (tower 3 = AI CORP., the boss's company) */
const HERO_TOWER = 3;
const HERO_CO = HERO_TOWER;
const LADDER_SEED = 1;
const CLIMBER_SEED = 11;
/** the echo tower next door (hook 1's ECHO_TOWER) and its climber's company */
const ECHO_TOWER = 4;
const ECHO_CO = ECHO_TOWER;
/** the rung of "right back here" (hook 1's frame was rung 5) */
const DARK_I = 6;
/** the step up to rung 6: this long before "Then" (0 = on the cut, so Rich! never hides him) */
const STEP6_LEAD = 0.0;
/** `Rich!` blinks this many times, lit for good on "rich" (so the blinks run over "gets"), then holds until "Then"
 *  (sweep 9, critic #7: it blinked on from "somebody", 0.7 s before "rich", the sign saying the punchline early) */
const RICH_BLINKS = 3;
const RICH_BLINK_HZ = 7;
/** how `Rich!` comes on (sweep 10, critic 3 #5: the whole sign, script and bulbs, blinked on and off at 7 Hz over
 *  "gets", four flashes two frames long). 'chase' = over "gets" only the border's bulbs run round (one bulb in three
 *  lit, travelling), the script strikes once on "rich" and holds; 'blink' = the old blinks */
const RICH_ON = 'chase' as 'chase' | 'blink';
/** `Rich!` hangs this far above the climber's head and out in front of the cage hoops (m), and its size */
const RICH_ABOVE = 0.75;
const RICH_OUT = 1.25;
const RICH_SIZE = { w: 2.1, h: 0.9 };
/** how `Rich!` hangs (sweep 7: it floated in the air over his head with nothing holding it): two steel hanger rods
 *  from its top at x = ±rodX rise `up` m to a pair of angle-iron arms that run back at x = ±armX (outside the cage,
 *  inside the plates' gap) into the tower's lattice `back` m behind the ladder's face. Sign-local metres */
const RICH_HANG = { rodX: 0.88, up: 1.15, armX: 1.12, back: 0.35, rod: 0.016, arm: 0.05 };
/** the coins: how many, when they start (after "rich"), how long they pour */
const COINS = 170;
const COIN_LAG = 0.0;
const COIN_POUR = 0.45;
/** they tumble down through the frame this far in front of the PAYOUT plate (m, toward the camera) */
const COIN_NEAR = [2.2, 5.0];
/** the camera's kick on "fine" and on each "One" (m), and its decay (s) */
const KICK = 0.03;
const KICK_TAU = 0.18;
/** a cycle's crane starts this long after its "rung" and lands this long before the next "One" */
const CRANE_IN = 0.0;
const CRANE_LAND = 0.04;
/** hook 1's grade (hook1.ts GRADE): the loop wears the same light */
const GRADE = { exposure: 1.0, bloom: 0.5, bloomRadius: 0.85, halation: 0.32, saturation: 1.04, contrast: 1.08, vignette: 0.45 };
/** the cloud above the climber through the cycles (m above his rung; hook 1's last notch) */
const CYCLE_CLOUD = 1.8;
/**
 * 9:16 only: the hero ladder's unlit PAYOUT rows above the lit ones take a film of the board's amber that dies off
 * with height (ld-ladder ROW_FILM; its level, falloff and colour live there), so the phone frame's upper half reads as
 * the same board going on up into the dark rather than plain black. `k` scales ROW_FILM.level.
 * OFF by default (sweep 10 round 8, sixth stretch: not clearly better; the upper half is the dark cloud and the
 * board's end, which no film on the cans reaches; it only turns the two rows above the lit ones a flat ochre).
 * `?looprows=1` turns it on to look again.
 */
const ROWS_P = { on: typeof location !== 'undefined' && location.search.includes('looprows=1'), k: 3 };
/**
 * 9:16 only: THE WHOLE PRICE LIST ON A PHONE (sweep 10 round 9, critic 9's defect 1; `&looplow=0` = the phone lens
 * as it was). The cycles' phone lens stood 2.6 m over the climber's rung and rose a whole rung with him each cycle:
 * the lit rows and the climber sat in the lower 40 to 55% of the tall frame, the list's first rows had left through
 * its foot, and everything above was the black cloud with the lyric card in it, for six seconds. A phone frame wide
 * enough for the longest number is as tall as the whole list (16.5 m at the ladder's face), so now it stands on the
 * foot platform and barely rises: every row from $10,000,000,000 up stays in frame, the list grows up the frame row
 * by row, and the climber ends in its upper third, just under the card. 16:9 keeps its crane of one whole rung.
 *   eye    the lens's height when the cycles start (ladder-local m; the frame's lower edge meets the ladder's face
 *          7.4 m under it, its upper edge 9.2 m over it: 6.45 puts the lower edge 0.9 m under the foot platform, y 0)
 *   crane  how much of a rung the lens rises per cycle (1 = with the climber, as 16:9; 0 = a still frame)
 *   pull   "Then we're right back here" starts on hook 1's "In the dark" frame as before; from this word of the
 *          line it eases out to the cycles' first frame, so "One" is no cut in 9:16 (it was a cut between two
 *          near-equal frontal frames)
 * More of the tower's foot: lower `eye`. The climber's head too near the card on the last rung: lower `eye` or
 * `crane`. QA without an edit: `&loopeye=<m>`, `&loopcrane=<x>`.
 */
const LOW_P = (() => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const num = (key: string, d: number) => {
    const q = sp ? sp.get(key) : null;
    const v = q === null ? NaN : Number(q);
    return isFinite(v) ? v : d;
  };
  return { on: !(sp && sp.get('looplow') === '0'), eye: num('loopeye', 6.45), crane: num('loopcrane', 0.15), pull: 'here' as const };
})();
/** the extrapolation plate, bolted to the tower right of the TOP RUNG? column (ladder-local centre, size): in
 *  frame from the jackpot (rung 5) to the last cycle (rung 10) in 16:9 */
const EXTRA = { x: 4.45, y: 8.35, w: 1.75, h: 1.05 };
/** the arms from its inner edge back to the column: how long, their section, their heights either side of its centre */
const EXTRA_ARMS = { len: 0.5, t: 0.045, dy: [0.34, -0.34] };
/** the cycles' frame (16:9): from the left end of PAYOUT 9 (the longest that lights) to past the plate (m) */
const CYCLE_RIGHT = 5.55;
const CYCLE_FOV = 40;
const CYCLE_FOV_P = 56;
/** portrait cycles frame the number: from PAYOUT 9's left end to just past the ladder's right rail */
const CYCLE_RIGHT_P = 1.5;
/** the camera's height and its target's as `rung − value` (negative = above the rung): the frame looks a little up,
 *  the climber below the lyric band, the number that strikes mid-frame */
const CYCLE_EYE = -0.4;
const CYCLE_AIM = -1.1;
/** apertures (world m) */
const AP = { jackpot: 0.045, cycle: 0.035 };

// ---------------------------------------------------------------- state
let T: DTimes;
let night: Night;
let hero: Ladder;
let echo: Ladder;
let climber: Figure;
let echoClimber: Figure;
let extra: EnamelPlate;
let rich: NeonSign;
let richIds: number[] = [];
let richBorder: ChaserBorder;
const richGroup = new THREE.Group();
let coins: THREE.InstancedMesh;
const COIN = { r: 0.085, h: 0.011 };

type ShotId = 'jackpot' | 'dark' | 'cycle';
function shotId(ft: number): ShotId {
  if (ft < T.then) return 'jackpot';
  if (ft < T.one[0]) return 'dark';
  return 'cycle';
}
/** which cycle (0..3) and when its crane must land */
function cycleOf(ft: number) {
  let c = 0;
  for (let k = 0; k < 4; k++) if (ft >= T.one[k]) c = k;
  const end = c < 3 ? T.one[c + 1] : T.bridgeOn;
  return { c, start: T.one[c], end };
}

/** every strike time on the hero ladder (index 0 = rung 1) */
function heroState(): LadderState {
  const step6 = T.then - STEP6_LEAD;
  const rungs = [-1e9, -1e9, -1e9, -1e9, -1e9, step6, ...T.one];
  const payout = [-1e9, -1e9, -1e9, -1e9, T.fine, ...T.more];
  const top = rungs.map((r) => (r < -1e8 ? r : r + TOP_LAG));
  // the cycles' `??` strike on "rung"
  for (let k = 0; k < 4; k++) top[6 + k] = T.rung[k];
  const tags = rungs.map((r) => (r < -1e8 ? r : r + TAG_LAG));
  const dollars = payout.map((p) => (p < -1e8 ? p : p + DOLLAR_LAG));
  return { rungs, reach: true, payout, top, tags, dollars };
}

/** the camera for the jackpot shot (ladder-local), u = 0..1 across it: PAYOUT 5, the climber, Rich! and the plate */
function jackpotCam(portrait: boolean, u: number) {
  const e = easeInOutCubic(u);
  const xL = -1.4 - hero.payoutW[4] - 0.35;
  if (portrait) {
    // (9:16 lands exactly on the "In the dark" frame's first pose, so "Then" is no cut: the two framings were a
    //  rung apart, a jump cut. The polish pass, 2026-10-23)
    const cx = (xL + 1.5) / 2;
    const d = framings.dark(hero, DARK_I, true, 0);
    const dp = hero.group.worldToLocal(d.pos.clone());
    const dt = hero.group.worldToLocal(d.target.clone());
    const L = (a: number, b: number) => a + (b - a) * e;
    return { p: [L(cx, dp.x), L(5.4, dp.y), L(14.0, dp.z)], tg: [L(cx, dt.x), L(7.3, dt.y), L(0, dt.z)], fov: L(56, d.fov) };
  }
  const cx = (xL + EXTRA.x + EXTRA.w / 2 + 0.3) / 2;
  return { p: [cx + 0.2 * e, 5.8 + 0.1 * e, 10.4 - 0.8 * e], tg: [cx, 6.8 + 0.1 * e, 0], fov: 40 };
}

/** the cycles' camera anchor: the climber on rung r, the PAYOUT below him whole (ladder-local) */
function cycleCam(r: number, portrait: boolean) {
  const xL = -1.4 - hero.payoutW[8] - 0.35;
  const xR = portrait ? CYCLE_RIGHT_P : CYCLE_RIGHT;
  const fov = portrait ? CYCLE_FOV_P : CYCLE_FOV;
  const asp = portrait ? 9 / 16 : 16 / 9;
  const hh = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * asp);
  const D = (xR - xL) / 2 / Math.tan(hh);
  const cx = (xL + xR) / 2;
  const up = portrait ? 2.2 : 0;
  // 9:16 (LOW_P): the frame stands on the foot platform and rises `crane` of a rung per cycle
  if (portrait && LOW_P.on) {
    const y = LOW_P.eye + LOW_P.crane * (r - DARK_I);
    return { p: new THREE.Vector3(cx, y, D), tg: new THREE.Vector3(cx, y + CYCLE_EYE - CYCLE_AIM, 0), fov };
  }
  return { p: new THREE.Vector3(cx, r - CYCLE_EYE + up, D), tg: new THREE.Vector3(cx, r - CYCLE_AIM + up, 0), fov };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = dTimes(ctx);
    await signShopReady();
    night = await Night.create(ctx.cin, { layout: 'row' });
    ctx.group.add(night.group);
    hero = new Ladder({ env: ctx.cin.envMap, seed: LADDER_SEED });
    echo = new Ladder({ env: ctx.cin.envMap, seed: 2 });
    night.tower(HERO_TOWER).ladderFrame.add(hero.group);
    night.tower(ECHO_TOWER).ladderFrame.add(echo.group);
    climber = new Figure({ role: 'climber', name: SHARED.companies[HERO_CO].name, ladder: hero, seed: CLIMBER_SEED });
    echoClimber = new Figure({ role: 'climber', name: SHARED.companies[ECHO_CO].name, ladder: echo, seed: 12, poses: ['stop', 'climbL', 'climbR'] });
    ctx.group.add(climber.group, echoClimber.group);

    // the enamel caption: past rung 4 the numbers are our arithmetic (in frame through the loop)
    extra = await EnamelPlate.create({ id: 'ladder/loop/extrapolation', style: 'caption', lines: [SHARED.plates.extrapolation], width: EXTRA.w, height: EXTRA.h, seed: 7, wear: 0.45, maxLines: 4 });
    extra.group.position.set(EXTRA.x, EXTRA.y, 0.14);
    hero.group.add(extra.group);
    // its arms back to the TOP RUNG? column (sweep 8: it hung in the air beside the tower)
    {
      const steel = ldSurface({ color: '#191a1d', rough: 0.45, metal: 0.5, wet: 0.5 });
      const x0 = EXTRA.x - EXTRA.w / 2 - EXTRA_ARMS.len;
      for (const dy of EXTRA_ARMS.dy) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(EXTRA_ARMS.len + 0.1, EXTRA_ARMS.t, EXTRA_ARMS.t), steel);
        arm.position.set(x0 + EXTRA_ARMS.len / 2 + 0.05, EXTRA.y + dy, 0.1);
        hero.group.add(arm);
      }
    }

    // `Rich!`: a gold neon script sign with a bulb border over the one climber who gets paid
    rich = new NeonSign({});
    const f = neonFrame({ x: 0, y: 0, z: 0 });
    const R = rich.text(SHARED.loop.rich, { id: 'ladder/loop/rich', frame: f, box: { w: RICH_SIZE.w * 0.86, h: RICH_SIZE.h * 0.8 }, style: 'script', gas: 'gold', mount: 0.05, radius: 0.012, seed: 77 });
    richIds = R.tubes;
    rich.backer({ frame: f, w: RICH_SIZE.w, h: RICH_SIZE.h, depth: 0.07, color: '#1d1a1f' });
    rich.light(richIds, { p0: { x: -0.7, y: 0, z: 0.5 }, p1: { x: 0.7, y: 0, z: 0.5 }, power: 2.0 });
    rich.build();
    richGroup.add(rich.group);
    richBorder = new ChaserBorder({ width: RICH_SIZE.w - 0.1, height: RICH_SIZE.h - 0.1, spacing: 0.08, bulb: 0.02, light: 0.5 });
    richBorder.group.position.z = 0.01;
    richGroup.add(richBorder.group);
    // its hangers: rods up from the backer's top to two arms back into the tower (black steel, wet, catching the neon)
    {
      const steel = ldSurface({ color: '#151417', rough: 0.42, metal: 0.55, wet: 0.6 });
      const top = RICH_SIZE.h / 2;
      const yArm = top + RICH_HANG.up;
      for (const sx of [-1, 1]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(RICH_HANG.rod, RICH_HANG.rod, RICH_HANG.up, 8), steel);
        rod.position.set(sx * RICH_HANG.rodX, top + RICH_HANG.up / 2, -0.035);
        // a short cross piece on the arm's end that the rod hangs from
        const cross = new THREE.Mesh(new THREE.BoxGeometry(RICH_HANG.armX - RICH_HANG.rodX + RICH_HANG.arm, RICH_HANG.arm, RICH_HANG.arm), steel);
        cross.position.set(sx * (RICH_HANG.rodX + RICH_HANG.armX) / 2, yArm, -0.035);
        const len = RICH_OUT + RICH_HANG.back;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(RICH_HANG.arm, RICH_HANG.arm, len), steel);
        arm.position.set(sx * RICH_HANG.armX, yArm, -0.035 - len / 2);
        richGroup.add(rod, cross, arm);
      }
    }
    ctx.group.add(richGroup);

    // the coins (gold, catching the PAYOUT's light)
    const cg = new THREE.CylinderGeometry(COIN.r, COIN.r, COIN.h, 20);
    coins = new THREE.InstancedMesh(cg, ldSurface({ color: '#d9a43a', rough: 0.22, metal: 1, env: 1.2 }), COINS);
    coins.frustumCulled = false;
    ctx.group.add(coins);
  },

  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const id = shotId(ft);
    const portrait = cin.portrait;
    const st = heroState();

    // ---- the camera
    let pos: THREE.Vector3, tg: THREE.Vector3, fov: number, ap: number, focus: number | undefined;
    let cloudLocal: number;
    let kick = kickAt(t, T.fine, KICK_TAU);
    if (id === 'jackpot') {
      const c = jackpotCam(portrait, seg(t, T.loopOn, T.then));
      pos = hero.local(...(c.p as [number, number, number]));
      tg = hero.local(...(c.tg as [number, number, number]));
      fov = c.fov;
      ap = AP.jackpot;
      // (9:16 runs on into the dark frame without a cut: its cloud must already sit where that frame's starts)
      cloudLocal = portrait ? DARK_I + DARK_CLOUD[0] : 5 + 3.2;
    } else if (id === 'dark') {
      const d = darkShot(hero, DARK_I, portrait, T.then, T.one[0], [T.dark, T.pitch], t, ft);
      pos = d.shot.pos;
      tg = d.shot.target;
      fov = d.shot.fov;
      focus = d.shot.focus;
      if (portrait && LOW_P.on) {
        // 9:16 (LOW_P): from `pull` the frame eases out to the cycles' first frame, so "One" is no cut
        const e = easeInOutCubic(seg(t, T[LOW_P.pull], T.one[0]));
        const a = cycleCam(DARK_I, true);
        pos = pos.clone().lerp(hero.local(a.p.x, a.p.y, a.p.z), e);
        tg = tg.clone().lerp(hero.local(a.tg.x, a.tg.y, a.tg.z), e);
        fov += (a.fov - fov) * e;
        focus += (a.p.z - 0.12 - focus) * e;
      }
      ap = AP.cycle;
      cloudLocal = d.cloudLocal;
    } else {
      // each cycle: hold on dark(rung) while the rung, the number and the `??` strike, then crane exactly one rung
      const { c, end } = cycleOf(ft);
      const e = ease(t, T.rung[c] + CRANE_IN, end - CRANE_LAND);
      const a = cycleCam(DARK_I + c, portrait);
      const b = cycleCam(DARK_I + c + 1, portrait);
      const pp = a.p.clone().lerp(b.p, e);
      pos = hero.local(pp.x, pp.y, pp.z);
      const tt = a.tg.clone().lerp(b.tg, e);
      tg = hero.local(tt.x, tt.y, tt.z);
      fov = a.fov;
      // focus on the PAYOUT that strikes on "more"
      focus = a.p.z - 0.12;
      ap = AP.cycle;
      cloudLocal = DARK_I + c + e + CYCLE_CLOUD;
      kick += kickAt(t, T.one[c], KICK_TAU);
    }
    pos.add(dip(kick, KICK));
    if (tg.y < pos.y) tg.y = pos.y; // the camera rule: never look down
    cin.shot(pos, tg, { fov, focus: focus ?? pos.distanceTo(tg), aperture: ap });

    // ---- the ladders and the climbers
    hero.update(cin, t, { ...st, frameT: ft, rowFilm: portrait && ROWS_P.on ? ROWS_P.k : 0 });
    echo.update(cin, t, { frameT: ft, rungs: DARK_I, reach: true, payout: DARK_I - 1, top: DARK_I, tags: DARK_I, dollars: DARK_I - 1 });
    const cl = climbAt(ft, [T.then - STEP6_LEAD, ...T.one], { from: 5, settle: 0.7 });
    climber.update(cin, t, { ft, pose: cl.pose, motion: cl.motion, ladder: hero, rung: cl.rung });
    checkClimber('loop/climber', ft, climber, hero, cl.rung);
    echoClimber.update(cin, t, { ft, pose: 'stop', ladder: echo, rung: DARK_I });

    // ---- the enamel plate (bolted to the tower; lit by its own work lamp)
    extra.update(ft, { lamp: 1 });

    // ---- Rich! over the climber (somebody, not everyone)
    // hung on the tower over his head on rung 5 (it stays put when he steps up)
    richGroup.position.copy(hero.local(0.05, 5 + climber.H + RICH_ABOVE, RICH_OUT));
    let rl = 0;
    const richOn = T.rich - RICH_BLINKS / RICH_BLINK_HZ;
    if (ft >= richOn && ft < T.then) {
      const x = ft - richOn;
      const blink = x < RICH_BLINKS / RICH_BLINK_HZ ? (Math.floor(x * RICH_BLINK_HZ * 2) % 2 === 0 ? 1 : 0) : 1;
      rl = (RICH_ON === 'chase' ? strike(ft, T.rich, 77, { flashes: 1 }) : blink) * unstrike(ft, T.then - 0.05, 5);
    }
    // the border's bulbs: with 'chase' they run from the start of the wind-up, whatever the script does
    const richBulbs = RICH_ON === 'chase' ? (ft >= richOn && ft < T.then - 0.05 ? 1 : 0) : rl > 0 ? 1 : 0;
    rich.set(richIds, rl);
    rich.update(cin, { master: 1 });
    // (the dark sign and its hangers are there from the shot's start: it used to appear out of the air 0.5 s before
    //  it lit, sweep 7)
    richGroup.visible = ft < T.then;
    richBorder.update(ft, { rate: ft > T.rich ? 24 : 9, level: richBulbs, mode: ft < T.rich && RICH_ON === 'blink' ? 'blink' : 'chase' });

    // ---- the coins: a payout pours past the lens on "rich" (pure function of time: each coin's own fall)
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const plate = hero.plateFrame(5, 'payout');
    const t0 = T.rich + COIN_LAG;
    for (let i = 0; i < COINS; i++) {
      const born = t0 + hash(i * 1.3) * COIN_POUR;
      const age = t - born;
      if (age < 0 || age > 2.4 || ft >= T.then) {
        m.makeScale(0, 0, 0);
        coins.setMatrixAt(i, m);
        continue;
      }
      // a shower of coins thrown up out of the PAYOUT plate, tumbling down through the frame in front of it
      // a geyser out of the PAYOUT plate's right half (the side by the ladder), up and toward the lens
      const ox = (hash(i * 2.7) - 0.25) * plate.w * 0.75;
      const vx = (hash(i * 3.1) - 0.35) * 2.4;
      const z0 = COIN_NEAR[0] * hash(i * 4.3) * 0.4;
      const vz = (COIN_NEAR[0] + hash(i * 6.1) * (COIN_NEAR[1] - COIN_NEAR[0])) * 1.2;
      const vy = 3.4 + hash(i * 5.9) * 3.2;
      const p = new THREE.Vector3(plate.center.x + ox + vx * age, plate.center.y - 0.2 + vy * age - 4.9 * age * age, plate.center.z + 0.3 + z0 + vz * age);
      q.setFromEuler(new THREE.Euler(age * (6 + 9 * hash(i * 7.7)), age * (3 + 5 * hash(i * 8.1)), hash(i) * 6));
      m.compose(p, q, s);
      coins.setMatrixAt(i, m);
    }
    coins.instanceMatrix.needsUpdate = true;

    // ---- the night
    night.update(cin, t, { frameT: ft, cloudBase: hero.local(0, cloudLocal, 0).y });

    const g = cin.grade;
    g.exposure = GRADE.exposure;
    g.bloom = GRADE.bloom;
    g.bloomRadius = GRADE.bloomRadius;
    g.halation = GRADE.halation;
    g.saturation = GRADE.saturation;
    g.contrast = GRADE.contrast;
    g.vignette = GRADE.vignette;
  },
  // high in the black above the ladder and the climber (as hook 1's "In the dark"), never over a PAYOUT's numbers:
  // every loop frame keeps the band above the climber's head and Rich!
  lyrics: () => ({ ...CLIMB, place: 'high' }),
};
export default section;
