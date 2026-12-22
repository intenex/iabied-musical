import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_PRE2 } from '../copy.ts';
import { seg, smooth, hash } from '../../../kit/anim.ts';
import { Cutout } from '../../../kit/cutout.ts';
import { BOARD } from '../../../heroes/sd-board.ts';
import { SEATS, seatIndex, seatFrame, bowlPoint, VIEWS } from '../../../heroes/sd-stadium.ts';
import { INK, DOWN, CLEAR, CARD_GRADE, cardsEye, type Layer, type Picture, type Region } from '../../../heroes/sd-cards.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { preTimes, type PreTimes } from './c-time.ts';
import { CWorld } from './c-world.ts';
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
 *   Q6 earth   → "and"                  from high in the west stand's upper tier: the east stand flips into the
 *                                       Earth (the Americas this time) full of gaps, empty seats all over it
 *   Q7 sit     → "you" + 0.5            close, from the front: a wall of blue cards with a hole in it; a dad, his
 *                                       daughter, a mum and an old neighbour sit down there, look at us, and on "you"
 *                                       lift theirs: the wall is whole (our own company, cutouts)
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
/**
 * Q7: a hole in the wall of cards, from the front: a dad, his daughter, a mum and an old neighbour take the four empty
 * seats (`seats`, one of our own at either end: `ends`) and lift their cards on "you", and the wall is whole. They are our
 * own company, cutouts filmed for this shot: show/numbers/shut.hpp, `GapFilled` (docs/numbers.md, "Cutouts").
 * `front`, `cols`: the rows and seats between the lens and them, left empty; `behind`: this many rows behind them have no gaps.
 */
const SITTERS = { sec: 36, row: 15, seats: [19, 22] as [number, number], ends: [18, 23] as [number, number], front: [8, 14] as [number, number], cols: [10, 31] as [number, number], behind: 8 };
/** Q7: the lens: m in front of the row's feet, up from their step and what it looks at (up), the field; it starts `lead` s before "and" */
const SITCAM = { along: 20.5, dist: 3.3, y: 1.24, aim: 1.2, fov: 26, alongP: 21, yP: 1.3, aimP: 1.42, fovP: 40, push: 0.12, aperture: 0.02, lead: 0.04, tail: 0.5 };
/** Q7's people against the stand behind them: a plain exposure */
const SIT_WHO = { gain: 1 };
/** Q8: the slow pull back (m) */
const PULL = { back: 8, up: 4 };

// ---------------------------------------------------------------- state
let T: PreTimes;
let CT: CountTimes;
let W: CWorld;
let PIC: { when: Picture; who: Picture; us: Picture; earth: Picture };
/** 9:16's words in seat space (built in setup) */
let WORDS: Layer[] = [];
/** Q7: the seats its people take, and those between them and the lens */
let sitSeats: number[] = [];
let sitters!: Cutout;
let NORTH_P: Region;
let FAR_H: Region;
/** the stands' regions for this aspect (9:16 draws on the middle of each stand) */
let ST: Stands;
/** the extra empty seats, and each one's ink in the Earth */
let gaps: number[] = [];
const gapInk = new Map<number, number>();

type Shot = 'clock' | 'when' | 'who' | 'us' | 'board' | 'earth' | 'sit' | 'whole';
function shotAt(ft: number): Shot {
  if (ft < T.when) return 'clock';
  if (ft < T.if2 + 0.2) return 'when';
  if (ft < T.who) return 'who';
  if (ft < T.it) return 'us';
  if (ft < T.world - 0.05) return 'board';
  if (ft < T.and - SITCAM.lead) return 'earth';
  if (ft < T.you + SITCAM.tail) return 'sit';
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
      const u = smooth(seg(t, T.world - 0.05, T.and - SITCAM.lead));
      return { p: eye, tg, fov: (P ? HIGH.pfov : HIGH.fov) * (1 - 0.06 * u), ap: 0, near: 0.5 };
    }
    case 'sit': {
      const at = P ? SITCAM.alongP : SITCAM.along;
      const f = seatFrame(seatIndex(SITTERS.sec, SITTERS.row, Math.floor(at)));
      const g = seatFrame(seatIndex(SITTERS.sec, SITTERS.row, Math.ceil(at)));
      const mid = f.foot.clone().lerp(g.foot, at - Math.floor(at));
      const u = smooth(seg(t, T.and - SITCAM.lead, T.you + SITCAM.tail));
      const p = mid.clone().addScaledVector(f.facing, SITCAM.dist - SITCAM.push * u).add(V(0, P ? SITCAM.yP : SITCAM.y, 0));
      return { p, tg: mid.add(V(0, P ? SITCAM.aimP : SITCAM.aim, 0)), fov: P ? SITCAM.fovP : SITCAM.fov, ap: SITCAM.aperture, focus: SITCAM.dist - SITCAM.push * u, near: 0.1 };
    }
    case 'whole': {
      const eye = highEye();
      const tg = W.cards.regionCentre(FAR_H).add(V(0, HIGH.aimY, 0));
      const u = smooth(seg(t, T.you + SITCAM.tail, T.end + 0.5));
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
  if (id === 'sit') missing.push(...sitSeats);
  return { base: DOWN, layers, missing, fillEmpty: T.you + 0.1, lights: { level: 1 } };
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
    sitters = new Cutout('shut-gap');
    ctx.group.add(sitters.mesh);
    sitSeats = [];
    for (let c = SITTERS.ends[0]; c <= SITTERS.ends[1]; c++) sitSeats.push(seatIndex(SITTERS.sec, SITTERS.row, c));
    for (let r = SITTERS.front[0]; r <= SITTERS.front[1]; r++) for (let c = SITTERS.cols[0]; c <= SITTERS.cols[1]; c++) sitSeats.push(seatIndex(SITTERS.sec, r, c));
    // the gaps: seats inside the globe (land or sea), spread by a hash (none round Q7's seats)
    const around = new Set(sitSeats);
    for (let r = SITTERS.row; r <= SITTERS.row + SITTERS.behind; r++) for (let c = SITTERS.cols[0]; c <= SITTERS.cols[1]; c++) around.add(seatIndex(SITTERS.sec, r, c));
    const inks = inkMap(W.cards, FAR_H, PIC.earth);
    const cand: number[] = [];
    for (const [i, ink] of inks) if ((ink === INK.sea || ink === INK.land) && hash(i * 0.37) < 0.012 && !around.has(i)) cand.push(i);
    gaps = cand.slice(0, GAPS);
    for (const i of gaps) gapInk.set(i, inks.get(i) ?? INK.sea);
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
  async prepare({ cin }, t) {
    await W.ready();
    if (shotAt(t) === 'sit') await sitters.load(cin, t);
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
    });
    sitters.place(cin, { on: id === 'sit', gain: SIT_WHO.gain, behind: true });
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
