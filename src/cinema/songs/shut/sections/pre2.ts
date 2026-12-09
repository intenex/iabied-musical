import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_PRE2 } from '../copy.ts';
import { SD } from '../palette.ts';
import { seg, smooth, hash } from '../../../kit/anim.ts';
import { minJerk, move } from '../../../kit/motion.ts';
import { BOARD } from '../../../heroes/sd-board.ts';
import { SEATS, seatIndex, seatFrame, bowlPoint, VIEWS } from '../../../heroes/sd-stadium.ts';
import { INK, INK_HEX, DOWN, CLEAR, CARD_GRADE, cardsEye, type Layer, type Picture, type Region } from '../../../heroes/sd-cards.ts';
import type { SdPose } from '../../../heroes/sd-people.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { preTimes, type PreTimes } from './c-time.ts';
import { CWorld, seatsNear } from './c-world.ts';
import { FAR_U, stands, wordPic, earthPic, usPic, inkMap, regionFov, portraitView, seatWordFn, type Stands } from './c-pics.ts';

/**
 * PRE2 · ≈92.22–103.97 · THE SAME QUESTIONS; EVERYONE'S ANSWER (builder C). Storyboard: docs/storyboard-18.md ›
 * PRE2 (as PRE1, new angles, never a repeated frame). Brief as pre1 (Ch. 13 "If not now, when?"; Ch. 14 the will to
 * live; not easy).
 * Shots (chosen on the frame time, moving on sub.t):
 *   Q1 clock   start → "when?"          from the north end of the track, straight up at the scoreboard's clock
 *                                       through the haze: NOW, NOW, NOW; the hands spin and stop on "when?"
 *   Q2 when    → If(2) + 0.2            from the south-west pylon's platform under its lamps: the north end flips
 *                                       WHEN? (drawn to read from the pylon)
 *   Q3 who     → "who?"                 the money shot from the west stand: the east stand flips WHO?
 *   Q4 us      → "It"                   the same camera, still pushing slowly in: US, with an arrow either side
 *                                       pointing down at the stand's own people
 *   Q5 board   → "world" − 0.05         up at the scoreboard from the track: NOT EASY. JUST EVERYONE. pushed in on
 *                                       "miracle"
 *   Q6 earth   → "means"                from high in the west stand's upper tier: the east stand flips into the
 *                                       Earth (the Americas this time) full of gaps, empty seats all over it
 *   Q7 sit     → "you" + 0.08           close, from behind: a nurse, a farmer, a kid and their mum sit down into
 *                                       the gaps and lift their cards on "you"
 *   Q8 whole   → end                    high in the west stand again: every gap fills at once on "you" and the
 *                                       Earth is whole; hold to the downbeat
 * Words: copy.ts › C_PRE2 (SHARED.pre / SHARED.it). Times: c-time.ts › preTimes. Edit map: ../EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** Q1: from the north end of the track, up at the clock (world camera; fov deg), the hands' spin */
/** (9:16, sweep 7 tenth pass) `pdrop` m: the portrait aim lowered on the board so it sits higher in the tall frame, the
 *  north stand's rows under it and less black sky over the clock (at 0 the sky was 40% of the frame) */
const UP = { pos: new THREE.Vector3(-3, 1.8, -93), fov: 13, pwide: 1.1, push: 3, pdrop: 9 };
const SPIN = { turns: 4, dur: 1.4 };
/** Q2: the south-west pylon (A's PYLONS index 2) platform view at the north end */
const PYLON = { p: 2, fov: 30, pfov: 48 };
/** Q3–Q4: the money shot (fov deg, lift m) and its one slow push from "If" to "It" (`push`: the fov's fraction). Q3
 *  and Q4 are one camera: the 8% cut-in on US read as a jump (the polish pass) */
const MONEY = { lift: 4.5, aimY: 6, fov: 21, pfov: 42, push: 0.1 };
/**
 * Q3, 16:9: the tiers WHO? stands in (0 = the lower tier, 1 = the middle, 2 = the balcony). Across all three the
 * word was fitted to the balcony's narrow span, and only its caps reached the balcony and its feet the lower tier:
 * the two walkways sliced fragments off the top and the bottom, and the W read as two V's (sweep 10, the critic's
 * row 12). In the middle and lower tiers it is one walkway through the letters' waist, and US with its arrows lands
 * in the same two tiers. 9:16 letters both in seat space and is untouched. `&sdwho=0`: all three.
 */
const WHO_TIERS = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdwho') === '0'), bands: [0, 1] };
/** Q4: US lands this long after "who?" (s) */
const US_AT = 0.06;
/** Q5: up at the board from the track (world camera; aim on the board, deg) */
const BOARDUP = { pos: new THREE.Vector3(7, 1.7, -88), aimY: 5.5, paimY: 6.5, fov: 20, pfov: 44, push: 4 };
const NOTEASY_LEAD = 0.05;
/** Q6/Q8: the Earth (the Americas), read from high in the west stand's upper tier (u, v, lift) */
const EARTH = { lon0: -78, lat0: 12, r: 0.46 };
const HIGH = { u: FAR_U.uc + 0.5, v: 0.95, lift: 3.2, fov: 30, pfov: 46, aimY: 3 };
/** Q6: how many extra empty seats in the Earth (deterministic), besides the stand's own strays */
const GAPS = 70;
/** Q7: the people who sit down (sec, row, seats; roles), the camera behind them (seat coords of the middle one) */
const SITTERS = { sec: 36, row: 15, seats: [19, 20, 21, 22], roles: ['nurse', 'kid', 'mom', 'farmer'] as const };
const SITCAM = { pos: new THREE.Vector3(-0.25, 1.75, -1.25), ppos: new THREE.Vector3(-0.2, 1.9, -1.05), fov: 52, pfov: 66 };
/** Q7: they sit (from s after "means", over `dur` s, each `stagger` s after the last: a min-jerk drop into the seat)
 *  and lift their cards round "you" (from `liftFrom` to `lift` s after it, a touch of overshoot and settle). It was a
 *  0.42 s drop and a 0.27 s snap of the arms that smeared (the polish pass) */
const SIT = { from: -0.25, dur: 0.55, stagger: 0.08, liftFrom: -0.12, lift: 0.33, card: 1.2, tail: 0.5, carry: 0.5, spread: [-0.045, 0, 0.045, 0.045] };
/*  sweep 7: they carry their cards at the chest while they sit (`carry`, a hold height: 0 lap, 0.5 chest, 1 face, 1.5
 *  overhead): at 0 the card lay on a lap fixed to the chest while the body folded, so the thighs swung up through it
 *  and the hands held nothing. The adults either side of the kid sit a little wide of their seats' centres (`spread`,
 *  m along the row from seat 19, nurse, kid, mum, farmer; the farmer moves with the mum): the kid's card, held at his
 *  face, sits at their elbows' height, and at the seats' 0.48 m pitch both neighbours' raised forearms went 3 cm
 *  through it (a card over his head instead put his arms into their elbows) */
/** Q8: the slow pull back (m) */
const PULL = { back: 8, up: 4 };

// ---------------------------------------------------------------- state
let T: PreTimes;
let CT: CountTimes;
let W: CWorld;
let PIC: { when: Picture; who: Picture; us: Picture; earth: Picture };
/** 9:16's words in seat space (built in setup) */
let WORDS: Layer[] = [];
/** Q7: B's fans between the lens and the sitters (hidden in that shot, so only the sitters' cards move on "you") */
let NEAR_CAM: number[] = [];
let NORTH_P: Region;
let FAR_H: Region;
/** the stands' regions for this aspect (9:16 draws on the middle of each stand) */
let ST: Stands;
/** the extra empty seats, and each one's ink in the Earth */
let gaps: number[] = [];
const gapInk = new Map<number, number>();
const sitters = SITTERS.seats.map((s) => seatIndex(SITTERS.sec, SITTERS.row, s));
/** the row's direction (world, unit) from the first sitter's seat to the last's */
const ROW_DIR = seatFrame(sitters[3]).pos.clone().sub(seatFrame(sitters[0]).pos).setY(0).normalize();

type Shot = 'clock' | 'when' | 'who' | 'us' | 'board' | 'earth' | 'sit' | 'whole';
function shotAt(ft: number): Shot {
  if (ft < T.when) return 'clock';
  if (ft < T.if2 + 0.2) return 'when';
  if (ft < T.who) return 'who';
  if (ft < T.it) return 'us';
  if (ft < T.world - 0.05) return 'board';
  if (ft < T.means) return 'earth';
  if (ft < T.you + SIT.tail) return 'sit';
  return 'whole';
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; focus?: number; near?: number };

const highEye = () => bowlPoint(HIGH.u, HIGH.v, HIGH.lift);

function camera(id: Shot, t: number, P: boolean): Cam {
  switch (id) {
    case 'clock': {
      const clock = W.board.world(BOARD.clock.x, BOARD.clock.y, 0);
      const u = smooth(seg(t, T.start, T.when));
      const p = UP.pos.clone().lerp(clock, (UP.push / UP.pos.distanceTo(clock)) * u);
      if (!P) return { p, tg: clock, fov: UP.fov, ap: 0, near: 0.5 };
      // 9:16: the whole board held in the narrow frame, the clock over it (its width fitted, with a margin)
      const mid = W.board.world(0, BOARD.h * 0.62, 0);
      const half = Math.atan2((BOARD.w / 2) * UP.pwide, p.distanceTo(mid));
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / (9 / 16)));
      return { p, tg: mid.lerp(clock, 0.35).add(V(0, -UP.pdrop, 0)), fov, ap: 0, near: 0.5 };
    }
    case 'when': {
      const v0 = VIEWS.pylon(PYLON.p, { target: V(0, 18, -128), portrait: P });
      const v = VIEWS.pylon(PYLON.p, { target: V(0, 18, -128), portrait: P, fov: P ? regionFov(W.cards, NORTH_P, v0.pos, 9 / 16, 1.08, v0.target) : PYLON.fov });
      const u = smooth(seg(t, T.when, T.if2 + 0.2));
      return { p: v.pos, tg: v.target.clone().add(V(0, 1.5 * u, 0)), fov: v.fov, ap: 0, near: 0.5 };
    }
    case 'who':
    case 'us': {
      if (P) {
        const v = portraitView('far', smooth(seg(t, T.if2, T.it)));
        return { p: v.pos, tg: v.target, fov: v.fov, ap: v.aperture, near: v.near };
      }
      const eye = cardsEye(FAR_U.uc).add(V(0, MONEY.lift, 0));
      const tg = W.cards.regionCentre(ST.FAR).add(V(0, MONEY.aimY, 0));
      const u = smooth(seg(t, T.if2, T.it));
      const pf = regionFov(W.cards, ST.FAR, eye, P ? 9 / 16 : 16 / 9, P ? 1.05 : 1.04, tg);
      const fov = pf * (1 - MONEY.push * u);
      return { p: eye, tg, fov, ap: 0, near: 0.5 };
    }
    case 'board': {
      const tg = W.board.world(0, P ? BOARDUP.paimY : BOARDUP.aimY, 0);
      const u = smooth(seg(t, T.it, T.world));
      return { p: BOARDUP.pos.clone().lerp(tg, (BOARDUP.push / BOARDUP.pos.distanceTo(tg)) * u), tg, fov: P ? BOARDUP.pfov : BOARDUP.fov, ap: 0, near: 0.5 };
    }
    case 'earth': {
      const eye = highEye();
      const tg = W.cards.regionCentre(FAR_H).add(V(0, HIGH.aimY, 0));
      const u = smooth(seg(t, T.world - 0.05, T.means));
      return { p: eye, tg, fov: (P ? HIGH.pfov : HIGH.fov) * (1 - 0.06 * u), ap: 0, near: 0.5 };
    }
    case 'sit': {
      const f = seatFrame(sitters[1]);
      const c = P ? SITCAM.ppos : SITCAM.pos;
      // seat coords: x the fan's left, y up, z toward the field
      const p = f.pos.clone().addScaledVector(f.right, -c.x).add(V(0, c.y, 0)).addScaledVector(f.facing, c.z);
      const tg = f.pos.clone().addScaledVector(f.facing, 1.4).add(V(0, 0.55, 0));
      return { p, tg, fov: P ? SITCAM.pfov : SITCAM.fov, ap: 0.006, focus: p.distanceTo(f.pos) * 0.9, near: 0.03 };
    }
    case 'whole': {
      const eye = highEye();
      const tg = W.cards.regionCentre(FAR_H).add(V(0, HIGH.aimY, 0));
      const u = smooth(seg(t, T.you + SIT.tail, T.end + 0.5));
      const back = eye.clone().sub(tg).setY(0).normalize();
      return { p: eye.addScaledVector(back, PULL.back * u).add(V(0, PULL.up * u, 0)), tg, fov: (P ? HIGH.pfov : HIGH.fov) * 0.94, ap: 0, near: 0.5 };
    }
  }
}

/** every card in the bowl at frame time ft */
function cardFrame(ft: number) {
  const layers: Layer[] = [
    { t0: T.when + 0.03, region: NORTH_P, picture: PIC.when, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.45 }, clean: true },
    { t0: T.if2 + 0.05, region: ST.FAR, picture: PIC.who, flip: { kind: 'wipe', dir: 'right', dur: 0.35 }, clean: true },
    { t0: T.who + US_AT, region: ST.FAR, picture: PIC.us, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.3 }, clean: true },
    // 9:16: WHO? and US lettered in seat space across the middle band
    ...WORDS,
    // Q6: the Earth on "world"; the gaps' cards stay down (their seats are empty) until "you"
    { t0: T.world, region: FAR_H, picture: PIC.earth, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.5 }, clean: true },
    { t0: T.world, fn: (i) => (gapInk.has(i) ? DOWN : CLEAR), flip: { kind: 'cut' } },
    // Q8: every gap's card up at once
    { t0: T.you + 0.1, fn: (i) => gapInk.get(i) ?? CLEAR, flip: { kind: 'scatter', dur: 0.25 } },
  ];
  const id = shotAt(ft);
  const missing: number[] = [];
  // the gaps are empty seats from the Earth until "you" (then everyone's there)
  if (ft >= T.world - 0.1 && ft < T.you + 0.1) missing.push(...gaps);
  if (id === 'sit') missing.push(...sitters, ...NEAR_CAM);
  return { base: DOWN, layers, missing, fillEmpty: T.you + 0.1, lights: { level: 1 } };
}

function personPose(i: number, id: Shot, t: number): SdPose | null {
  if (id !== 'sit') return null;
  const t0 = T.means + SIT.from + i * SIT.stagger;
  return {
    seat: sitters[i],
    sit: minJerk(seg(t, t0, t0 + SIT.dur)),
    pos: ROW_DIR.clone().multiplyScalar(SIT.spread[i] ?? 0),
    card: SIT.carry + move(t, T.you + SIT.liftFrom, T.you + SIT.lift, { over: 0.04, settle: 0.3 }) * (SIT.card - SIT.carry),
    cardOn: true,
    look: bowlPoint(seatFrame(sitters[i]).u + 0.5, 0.4),
    lookAmt: 0.3,
  };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = preTimes(ctx, 'pre2');
    ST = stands(ctx.cin.portrait);
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'pre2');
    const pv = VIEWS.pylon(PYLON.p, { target: V(0, 18, -128) });
    NORTH_P = ctx.cin.portrait ? { u0: 0.94, u1: 0.06, from: pv.pos, gaps: false, name: 'c/north-from-sw-pylon-p' } : { u0: 0.885, u1: 0.115, from: pv.pos, gaps: false, name: 'c/north-from-sw-pylon' };
    FAR_H = ctx.cin.portrait ? { u0: 0.2, u1: 0.3, from: highEye(), name: 'c/far-from-high-p' } : { u0: FAR_U.u0, u1: FAR_U.u1, from: highEye(), name: 'c/far-from-high' };
    PIC = {
      when: wordPic(W.cards, NORTH_P, C_PRE2.when, { id: 'pre2/when', ink: INK.red, bg: INK.white }),
      who: wordPic(W.cards, ST.FAR, C_PRE2.who, { id: 'pre2/who', ink: INK.white, bg: INK.black, words: !ctx.cin.portrait, bands: WHO_TIERS.on && !ctx.cin.portrait ? WHO_TIERS.bands : undefined }),
      us: usPic(W.cards, ST.FAR, C_PRE2.us, { id: 'pre2/us', words: !ctx.cin.portrait, bands: WHO_TIERS.on && !ctx.cin.portrait ? WHO_TIERS.bands : undefined }),
      earth: earthPic(W.cards, FAR_H, { lon0: EARTH.lon0, lat0: EARTH.lat0, r: EARTH.r }),
    };
    if (ctx.cin.portrait) {
      const F = ST.FAR;
      WORDS = [
        { t0: T.if2 + 0.05, region: F, fn: seatWordFn(W.cards, F, 1, C_PRE2.who, INK.white), flip: { kind: 'wipe', dir: 'right', dur: 0.35 }, clean: true },
        { t0: T.who + US_AT, region: F, fn: seatWordFn(W.cards, F, 1, C_PRE2.us, INK.white), flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.3 }, clean: true },
      ];
    }
    {
      const cp = camera('sit', T.means, ctx.cin.portrait).p;
      const mid = seatFrame(sitters[1]).pos.clone().add(V(0, 0.6, 0));
      NEAR_CAM = seatsNear([cp, cp.clone().lerp(mid, 0.33), cp.clone().lerp(mid, 0.66)], 1.15).filter((i) => !sitters.includes(i));
    }
    // the gaps: seats inside the globe (land or sea), spread by a hash; and the sitters' seats
    const inks = inkMap(W.cards, FAR_H, PIC.earth);
    const cand: number[] = [];
    for (const [i, ink] of inks) if ((ink === INK.sea || ink === INK.land) && hash(i * 0.37) < 0.012 && !sitters.includes(i)) cand.push(i);
    gaps = cand.slice(0, GAPS);
    for (const i of [...gaps, ...sitters]) gapInk.set(i, inks.get(i) ?? INK.sea);
    W.addPeople(
      ctx,
      SITTERS.roles.map((role, k) => ({
        role,
        opts: { variant: 5 + k * 3, card: { front: INK_HEX[gapInk.get(sitters[k]) ?? INK.sea] ?? SD.cardSea, back: SD.cardWhite }, seat: [SITTERS.sec, SITTERS.row, SITTERS.seats[k]] as [number, number, number] },
      })),
    );
    // the board: chorus 1's count up; the clock spins to "when?"; the pre-chorus's two lines
    const B = W.board;
    B.set('head', C_PRE2.board.head, { tone: 'yellow' }).set('line1', null).set('line2', null).set('cap', null).set('next', null);
    B.set('nameL', SHARED.count.watched).set('nameR', SHARED.count.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.clock(T.when, { turns: SPIN.turns, dur: SPIN.dur });
    B.slide('line2', C_PRE2.board.notEasy, T.miracle - NOTEASY_LEAD);
    void SEATS;
  },
  async prepare() {
    await W.ready();
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = shotAt(ft);
    const c = camera(id, t, P);
    // (no handheld shake as the gaps fill: the lens holds its pull)
    const pos = c.p.clone();
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(c.tg), aperture: c.ap });
    W.update(cin, ctx, sub, {
      stadium: { near: c.near ?? 0.2 },
      cards: cardFrame(ft),
      board: { level: 1 },
      people: (i) => personPose(i, id, t),
    });
    Object.assign(cin.grade, CARD_GRADE);
  },
  hud(ctx, t) {
    if (!location.search.includes('cdebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`C pre2 · ${shotAt(t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? shotAt(t) : 'clock';
    const P = ctx.cin.portrait;
    if (id === 'clock') return { ...RALLY, place: P ? 0.1 : 'low' };
    if (id === 'when') return { ...RALLY, place: P ? 0.86 : 'low' };
    if (id === 'who' || id === 'us') return { ...RALLY, place: 'high' };
    if (id === 'board') return { ...RALLY, place: 'low' };
    if (id === 'sit') return { ...RALLY, place: 'high' };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
