import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_PRE1 } from '../copy.ts';
import { SD } from '../palette.ts';
import { seg, smooth, easeInOutCubic, hit, shake } from '../../../kit/anim.ts';
import { BOARD } from '../../../heroes/sd-board.ts';
import { seatIndex, seatFrame, bowlPoint } from '../../../heroes/sd-stadium.ts';
import { INK, INK_HEX, DOWN, CLEAR, CARD_GRADE, cardsEye, type Layer, type Picture } from '../../../heroes/sd-cards.ts';
import type { SdPose } from '../../../heroes/sd-people.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { preTimes, type PreTimes } from './c-time.ts';
import { CWorld, GAP } from './c-world.ts';
import { NORTH_U, FAR_U, stands, wordPic, earthPic, cellOf, regionFov, type Stands } from './c-pics.ts';

/**
 * PRE1 · ≈40.24–52.06 · IF NOT NOW; THAT MEANS YOU (builder C). Storyboard: docs/storyboard-18.md › PRE1. Brief:
 * docs/book/18-shut-it-down.md (Ch. 13: "If not now, when?": there is never a moment everyone agrees is the right
 * one; Ch. 14: it doesn't take a miracle, only awareness and the will to live; Ch. 13: not easy).
 * Shots (chosen on the frame time, moving on sub.t):
 *   C1 clock   start → "when?"           the long lens from the south stand's platform on the scoreboard's clock:
 *                                       every numeral reads NOW; the hands spin and stop on "when?"
 *   C2 when    "when?" → If(2) + LEAD2   a whip zoom out from the clock to the board and the north end under it,
 *                                       which flips WHEN? from the centre out (the clock still says NOW)
 *   C3 who     → "who?" − US_CUT        cut in on the north end: WHO? wipes across it on "If not us"
 *   C4 us      → "It"                   behind a row of the south stand (D's people, cards on their laps), the
 *                                       north end beyond them: on "who?" they point at themselves, and the north
 *                                       end answers US
 *   C5 board   → "world"                the scoreboard from a crane over the north end of the field: NO MIRACLE
 *                                       NEEDED tips in word by word, then NOT EASY. JUST EVERYONE. is pushed in on
 *                                       "miracle" (the fixture's lines go out)
 *   C6 earth   → "live"                 the money shot from the west stand: the east stand flips into THE EARTH on
 *                                       "world", complete but for one card; the lens finds the hole
 *   C7 gap     → "means"                close: YOUR seat, empty, its card lying on it, the slip taped to the card:
 *                                       SEC 37 · ROW 12 · SEAT 9 · YOU; the neighbours' cards up either side
 *   C8 pov     → "you" + POV_TAIL       point of view in that seat: your hands come up, pick the card up and lift
 *                                       it to eye level on "you"
 *   C9 whole   → end                    the money shot again: the last card flips up and the Earth is whole; a
 *                                       slow crane up and back through the held "you" into the chorus
 * Words: copy.ts › C_PRE1 (all SHARED.pre / SHARED.it), C_SEATCARD. Times: c-time.ts › preTimes. Edit map:
 * ../EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** C1: the clock's spin (whole turns of the minute hand) and how long it takes to wind down to "when?" (s) */
const SPIN = { turns: 3, dur: 1.35 };
/** C1 lens (deg; 16:9 / 9:16) from the south platform, a slow push over the shot */
const CLOCK_FOV = { land: [2.1, 1.85], port: [3.6, 3.2] };
/** C2: the whip zoom out (s) and where it ends (fov deg, the target's height between the stand and the board) */
const ZOOM = { dur: 0.5, land: 27, port: 40, tgtY: 30 };
/** C2 → C3: the cut comes this long after "If" (s) */
const LEAD2 = 0.2;
/** C3: the cut-in on the north end (fov deg) and the target's height */
const WHO_FOV = { land: 15, port: 30, tgtY: 20, drift: 0.6 };
/** C3: WHO? wipes in this long after "If" (s); C4 starts this long before "who?"; US lands this long after it */
const WHO_AT = 0.06;
const US_CUT = 0.32;
const US_AT = 0.3;
/** C4: the row of D's people (south stand, band 1: sec 45 row 8, the four seats at the aisle end) and the camera
 *  standing in the aisle beside them, a little behind (m: out into the aisle, back, up from their eyes) */
const ROW = { sec: 45, row: 8, seats: [1, 2, 3, 4], cam: { out: 1.0, back: 0.75, up: 0.32 }, fov: 46, pfov: 62, toNorth: 0.62, ptoNorth: 0.8 };
/** C5: the crane over the north end of the field (world) and its lens */
const CRANE = { pos: new THREE.Vector3(-7, 30, -72), ppos: new THREE.Vector3(-4, 29, -66), fov: 15.5, pfov: 36, push: 3, aimY: 3.0, paimY: 3.5 };
/** C5: NO MIRACLE NEEDED tips in this long after "It" (s); NOT EASY lands this long before "miracle" (s) */
const MIRACLE_AT = 0.45;
const NOTEASY_LEAD = 0.05;
/** C6: the Earth on the east stand (globe centre lon/lat, disc radius as a fraction of the stand), its ripple (s) */
const EARTH = { lon0: 28, lat0: 16, r: 0.46, ripple: 0.55 };
/** C6: the money shot's aim below the picture's centre (m, so the sky above holds the lyric), the zoom into the
 *  hole: starts this long after "world" (s), ends at "live" − 0.05, its end fov (deg) */
const MONEY = { drop: -5.5, fov: 21, pfov: 40 };
const FIND = { from: 0.45, endFov: 2.2, pendFov: 3.4 };
/** C7: the close on YOUR seat (seat coords: in front of it and above, looking down at the card) */
/** (from above and behind, over the row behind: you see the neighbours' backs and the backs of their cards, never a face) */
const GAPCAM = { pos: new THREE.Vector3(0.05, 1.08, -0.36), ppos: new THREE.Vector3(0.04, 1.12, -0.3), tgt: new THREE.Vector3(0.0, 0.05, 0.06), fov: 40, pfov: 54, push: 0.18 };
/** C7–C8: YOUR neighbours (D's people; [row, seat] in sec 37), holding their Earth cards up */
const NEIGHBOURS: [number, number][] = [
  [12, 8],
  [12, 10],
  [11, 9],
  [11, 10],
];
/** C7: the seat behind YOURS stays empty (the camera hangs over it) */
const BEHIND = seatIndex(37, 13, 9);
/** C8: the point of view: hands up (s from "means"), the pick, the lift onto "you"; the cut after "you" (s) */
const POV = { handsIn: 0.22, pick: [0.1, 0.5], lift: [-0.12, 0.22], fov: 52, pfov: 72, above: 0.12 };
const POV_TAIL = 0.34;
/** C9: YOUR card flips up this long after the cut (s); the slow crane up and back (m) */
const LAST_CARD = 0.06;
const PULL = { back: 10, up: 7, lift: 4.5 };

// ---------------------------------------------------------------- state
let T: PreTimes;
let CT: CountTimes;
let W: CWorld;
let PIC: { when: Picture; who: Picture; us: Picture; earth: Picture };
/** the stands' regions for this aspect (9:16 draws on the middle of each stand) */
let ST: Stands;
/** YOUR seat's ink in the Earth, and each neighbour's */
let gapInk: number = INK.sea;
const rowSeats = ROW.seats.map((s) => seatIndex(ROW.sec, ROW.row, s));
const nSeats = NEIGHBOURS.map(([r, s]) => seatIndex(37, r, s));
let nInks: number[] = [];

type Shot = 'clock' | 'when' | 'who' | 'us' | 'board' | 'earth' | 'gap' | 'pov' | 'whole';
function shotAt(ft: number): Shot {
  if (ft < T.when) return 'clock';
  if (ft < T.if2 + LEAD2) return 'when';
  if (ft < T.who - US_CUT) return 'who';
  if (ft < T.it) return 'us';
  if (ft < T.world) return 'board';
  if (ft < T.live) return 'earth';
  if (ft < T.means) return 'gap';
  if (ft < T.you + POV_TAIL) return 'pov';
  return 'whole';
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; focus?: number; near?: number };

/** the money shot's eye (the west stand's platform, a little higher than A's so no heads cross the lens) */
const moneyEye = () => cardsEye(FAR_U.uc).add(V(0, PULL.lift, 0));
const moneyTarget = () => W.cards.regionCentre(ST.FAR_ROUND).add(V(0, -MONEY.drop, 0));

function camera(id: Shot, t: number, P: boolean): Cam {
  const south = cardsEye(NORTH_U.uc);
  const clock = W.board.world(BOARD.clock.x, BOARD.clock.y, 0);
  switch (id) {
    case 'clock': {
      const f = P ? CLOCK_FOV.port : CLOCK_FOV.land;
      const u = smooth(seg(t, T.start, T.when));
      return { p: south, tg: clock, fov: f[0] + (f[1] - f[0]) * u, ap: 0, near: 0.5 };
    }
    case 'when': {
      const f = P ? CLOCK_FOV.port : CLOCK_FOV.land;
      const u = easeInOutCubic(seg(t, T.when - 0.02, T.when - 0.02 + ZOOM.dur));
      const end = V(0, ZOOM.tgtY, clock.z + 12);
      // fov eases in log space (a zoom's perceived speed is constant in log fov)
      const fEnd = P ? Math.max(ZOOM.port, regionFov(W.cards, ST.NORTH, south, 9 / 16, 1.08, end)) : ZOOM.land;
      const fov = Math.exp(Math.log(f[1]) + (Math.log(fEnd) - Math.log(f[1])) * u);
      return { p: south, tg: clock.clone().lerp(end, u), fov, ap: 0, near: 0.5 };
    }
    case 'who': {
      const u = smooth(seg(t, T.if2 + LEAD2, T.who));
      const tg = V(0, WHO_FOV.tgtY + WHO_FOV.drift * u, -128);
      return { p: south, tg, fov: regionFov(W.cards, ST.NORTH, south, P ? 9 / 16 : 16 / 9, P ? 1.13 : 1.05, tg), ap: 0, near: 0.5 };
    }
    case 'us': {
      const a = seatFrame(rowSeats[0]);
      const u = smooth(seg(t, T.who - US_CUT, T.it));
      const p = a.eye.clone().addScaledVector(a.right, ROW.cam.out - 0.15 * u).addScaledVector(a.facing, -ROW.cam.back + 0.1 * u).add(V(0, ROW.cam.up, 0));
      // along the row (their right shoulders, pointing hands) toward the north end beyond them
      const far = seatFrame(rowSeats[rowSeats.length - 1]).eye.clone().add(V(0, -0.2, 0));
      const north = bowlPoint(0, 0.42, 0.8);
      const dRow = far.clone().sub(p).normalize();
      const dNorth = north.clone().sub(p).normalize();
      const k = P ? ROW.ptoNorth : ROW.toNorth;
      const tg = p.clone().add(dRow.multiplyScalar(1 - k).add(dNorth.multiplyScalar(k)).normalize().multiplyScalar(10));
      return { p, tg, fov: P ? ROW.pfov : ROW.fov, ap: 0.004, focus: p.distanceTo(seatFrame(rowSeats[1]).eye), near: 0.05 };
    }
    case 'board': {
      const u = smooth(seg(t, T.it, T.world));
      const p0 = P ? CRANE.ppos : CRANE.pos;
      const tg = W.board.world(0, P ? CRANE.paimY : CRANE.aimY, 0);
      const p = p0.clone().lerp(tg, (CRANE.push / p0.distanceTo(tg)) * u);
      return { p, tg, fov: P ? CRANE.pfov : CRANE.fov, ap: 0.0, near: 0.5 };
    }
    case 'earth': {
      const gap = seatFrame(GAP).cardSeated;
      const u = easeInOutCubic(seg(t, T.world + FIND.from, T.live - 0.05));
      const fov0 = P ? MONEY.pfov : MONEY.fov;
      const fov = Math.exp(Math.log(fov0) + (Math.log(P ? FIND.pendFov : FIND.endFov) - Math.log(fov0)) * u);
      return { p: moneyEye(), tg: moneyTarget().lerp(gap, u), fov, ap: 0, near: 0.5 };
    }
    case 'gap': {
      const sc = W.seat!;
      const u = smooth(seg(t, T.live, T.means));
      const tg = sc.world(GAPCAM.tgt.x, GAPCAM.tgt.y, GAPCAM.tgt.z);
      const c = P ? GAPCAM.ppos : GAPCAM.pos;
      const p = sc.world(c.x, c.y, c.z).lerp(tg, GAPCAM.push * u);
      return { p, tg, fov: P ? GAPCAM.pfov : GAPCAM.fov, ap: 0.004, focus: p.distanceTo(tg), near: 0.03 };
    }
    case 'pov': {
      const sc = W.seat!;
      const eye = sc.eye();
      // your eyes: down at the card on the seat as you pick it up, then up with it toward the far side as you
      // lift it (an eased tilt on its own clock, not glued to the card, so the card moves in the frame)
      const f = seatFrame(GAP);
      const far = bowlPoint(f.u + 0.5, 0.3);
      const fwd = far.clone().sub(eye).normalize();
      const down = new THREE.Vector3().copy(f.facing).multiplyScalar(0.55).add(V(0, -1, 0)).normalize();
      const look = smooth(seg(t, T.you + POV.lift[0] - 0.05, T.you + POV.lift[1] + 0.15));
      const pick = smooth(seg(t, T.means, T.means + POV.pick[1]));
      const dir = down.clone().lerp(f.facing.clone().add(V(0, -0.45, 0)).normalize(), pick).lerp(fwd.clone().add(V(0, POV.above, 0)), look).normalize();
      return { p: eye, tg: eye.clone().addScaledVector(dir, 10), fov: P ? POV.pfov : POV.fov, ap: 0.003, focus: eye.distanceTo(sc.cardCentre()), near: 0.03 };
    }
    case 'whole': {
      const u = smooth(seg(t, T.you + POV_TAIL, T.end + 0.5));
      const eye = moneyEye();
      const tg = moneyTarget();
      const back = eye.clone().sub(tg).setY(0).normalize();
      return { p: eye.addScaledVector(back, PULL.back * u).add(V(0, PULL.up * u, 0)), tg, fov: P ? MONEY.pfov : MONEY.fov, ap: 0, near: 0.5 };
    }
  }
}

/** the seat card's pose in C7 (lying) and C8 (your hands) */
function seatPose(id: Shot, t: number) {
  if (id === 'gap') return { hands: 0 };
  if (id !== 'pov') return undefined;
  return {
    hands: seg(t, T.means - 0.05, T.means + POV.handsIn),
    pick: smooth(seg(t, T.means + POV.pick[0], T.means + POV.pick[1])),
    lift: smooth(seg(t, T.you + POV.lift[0], T.you + POV.lift[1])),
  };
}

/** every card in the bowl at frame time ft */
function cardFrame(ft: number) {
  const layers: Layer[] = [
    // C2: WHEN? on the north end, from the centre out, as the hands stop
    { t0: T.when + 0.03, region: ST.NORTH, picture: PIC.when, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.45 }, clean: true },
    // C3: WHO?, then US on "who?"
    { t0: T.if2 + WHO_AT, region: ST.NORTH, picture: PIC.who, flip: { kind: 'wipe', dir: 'right', dur: 0.35 }, clean: true },
    { t0: T.who + US_AT, region: ST.NORTH, picture: PIC.us, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.35 }, clean: true },
    // C6: the Earth on the east stand, from the centre out, on "world"; YOUR seat stays down (its card on the seat)
    { t0: T.world, region: ST.FAR_ROUND, picture: PIC.earth, flip: { kind: 'ripple', at: [0.5, 0.5], dur: EARTH.ripple }, clean: true },
    { t0: T.world, fn: (i) => (i === GAP ? DOWN : CLEAR), flip: { kind: 'cut' } },
    // C9: YOUR card up: the Earth whole
    { t0: T.you + POV_TAIL + LAST_CARD, fn: (i) => (i === GAP ? gapInk : CLEAR), flip: { kind: 'cut', jitter: 0 } },
  ];
  const id = shotAt(ft);
  const missing: number[] = [];
  // YOUR seat is empty until the point of view (you sit down in it): then it's you
  if (ft < T.you + POV_TAIL) missing.push(GAP);
  // the row in C4, the neighbours in C7–C8: D's people sit there
  if (id === 'us') missing.push(...rowSeats);
  if (id === 'gap' || id === 'pov') missing.push(...nSeats, BEHIND);
  return { base: DOWN, layers, missing, lights: { level: 1 } };
}

/** D's people: the row (C4) and YOUR neighbours (C7–C8) */
function personPose(i: number, id: Shot, t: number): SdPose | null {
  const nRow = ROW.seats.length;
  if (i < nRow) {
    if (id !== 'us') return null;
    return {
      seat: rowSeats[i],
      sit: 1,
      card: 0,
      cardOn: true,
      point: smooth(seg(t, T.who - 0.1 + i * 0.05, T.who + 0.2 + i * 0.05)),
      look: bowlPoint(0, 0.5, 0.8),
      lookAmt: 0.4,
    };
  }
  if (id !== 'gap' && id !== 'pov') return null;
  const k = i - nRow;
  // in the point of view, the neighbours beside you would put their raised arms across the lens: they're the
  // gap shot's only (the row in front stays)
  if (id === 'pov' && NEIGHBOURS[k][0] === 12) return null;
  return { seat: nSeats[k], sit: 1, card: 1, cardOn: true, look: bowlPoint(seatFrame(GAP).u + 0.5, 0.4), lookAmt: 0.3 };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = preTimes(ctx, 'pre1');
    ST = stands(ctx.cin.portrait);
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'pre1', { seatCard: true });
    PIC = {
      when: wordPic(W.cards, ST.NORTH, C_PRE1.when, { id: 'pre1/when', ink: INK.red, bg: INK.white }),
      who: wordPic(W.cards, ST.NORTH, C_PRE1.who, { id: 'pre1/who', ink: INK.white, bg: INK.black }),
      us: wordPic(W.cards, ST.NORTH, C_PRE1.us, { id: 'pre1/us', ink: INK.white, bg: INK.red }),
      earth: earthPic(W.cards, ST.FAR_ROUND, { lon0: EARTH.lon0, lat0: EARTH.lat0, r: EARTH.r }),
    };
    gapInk = cellOf(W.cards, ST.FAR_ROUND, PIC.earth, GAP)?.ink ?? INK.sea;
    nInks = nSeats.map((s) => cellOf(W.cards, ST.FAR_ROUND, PIC.earth, s)?.ink ?? INK.sea);
    // YOUR card's front is that ink (once the seat card has loaded)
    void W.ready().then(() => W.seat!.setFront(INK_HEX[gapInk] ?? SD.cardSea));
    // C4's row: mixed fans, a student, a grandmother, a teacher (D's people); then YOUR neighbours with Earth cards
    const roles = ['fan', 'student', 'fan', 'grandma', 'fan', 'teacher'] as const;
    W.addPeople(ctx, [
      ...ROW.seats.map((s, k) => ({
        role: roles[k % roles.length],
        opts: { variant: 30 + k * 7, card: { front: SD.cardWhite, back: SD.cardWhite }, seat: [ROW.sec, ROW.row, s] as [number, number, number] },
      })),
      ...NEIGHBOURS.map(([r, s], k) => ({
        role: 'fan' as const,
        opts: { variant: 60 + k * 11, card: { front: INK_HEX[nInks[k]] ?? SD.cardSea, back: SD.cardWhite }, seat: [37, r, s] as [number, number, number] },
      })),
    ]);
    // the board: the intro's fixture still up, the count before chorus 1; the clock spins to "when?"
    const B = W.board;
    const b = C_PRE1.board;
    B.set('head', b.head, { tone: 'yellow' }).set('line1', b.line1).set('line2', b.line2).set('nameL', b.watched).set('nameR', b.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.clock(T.when, { turns: SPIN.turns, dur: SPIN.dur });
    B.drop('line1', b.miracle, T.it + MIRACLE_AT);
    B.slide('line2', b.notEasy, T.miracle - NOTEASY_LEAD);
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
    const k = id === 'whole' ? 0.05 * hit(t, T.you + POV_TAIL + LAST_CARD, 0.2) : id === 'pov' ? 0.004 * hit(t, T.you, 0.25) : 0;
    const pos = c.p.clone().add(shake(t, k, 3));
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(c.tg), aperture: c.ap });
    W.update(cin, ctx, sub, {
      stadium: { near: c.near ?? 0.2 },
      cards: cardFrame(ft),
      board: { level: 1 },
      seat: seatPose(id, t),
      people: (i) => personPose(i, id, t),
    });
    Object.assign(cin.grade, CARD_GRADE);
  },
  shutter: (ctx, t) => (T && t >= T.when - 0.05 && t < T.when + ZOOM.dur + 0.05 ? 0.25 : 0.5),
  hud(ctx, t) {
    if (!location.search.includes('cdebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`C pre1 · ${shotAt(t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? shotAt(t) : 'clock';
    const P = ctx.cin.portrait;
    if (id === 'clock') return { ...RALLY, place: P ? 0.1 : 'low' };
    if (id === 'when' || id === 'who') return { ...RALLY, place: P ? 0.86 : 0.94 };
    if (id === 'us') return { ...RALLY, place: 'high' };
    if (id === 'board') return { ...RALLY, place: P ? 0.86 : 'low' };
    if (id === 'earth' || id === 'whole') return { ...RALLY, place: 'high' };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
