import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, C_PRE1 } from '../copy.ts';
import { SD } from '../palette.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { BOARD } from '../../../heroes/sd-board.ts';
import { seatIndex, seatFrame, bowlPoint } from '../../../heroes/sd-stadium.ts';
import { INK, INK_HEX, DOWN, CLEAR, CARD_GRADE, cardsEye, type Layer, type Picture } from '../../../heroes/sd-cards.ts';
import type { SdPose } from '../../../heroes/sd-people.ts';
import { countTimes, unwatchedAt, type CountTimes } from '../../../heroes/sd-map.ts';
import { preTimes, type PreTimes } from './c-time.ts';
import { CWorld, GAP, seatsNear } from './c-world.ts';
import { boardArc } from './b-cam.ts';
import { NORTH_U, FAR_U, stands, wordPic, earthPic, cellOf, regionFov, portraitView, seatWordFn, type Stands } from './c-pics.ts';
import { aislePos } from './a-cams.ts';

/**
 * PRE1 · ≈40.24–52.06 · IF NOT NOW; THAT MEANS YOU (builder C). Storyboard: docs/storyboard-18.md › PRE1. Brief:
 * docs/book/18-shut-it-down.md (Ch. 13: "If not now, when?": there is never a moment everyone agrees is the right
 * one; Ch. 14: it doesn't take a miracle, only awareness and the will to live; Ch. 13: not easy).
 * Shots (chosen on the frame time, moving on sub.t):
 *   C1 clock   start → "when?"           the long lens from the south stand's platform on the scoreboard's clock:
 *                                       every numeral reads NOW; the hands spin and stop on "when?"
 *   C2 when    "when?" → If(2) + LEAD2   a hard cut on "when?" from the clock to the board and the north end under
 *                                       it, which flips WHEN? from the centre out (the clock still says NOW)
 *   C3 who     → "who?" − US_CUT        cut in on the north end: WHO? wipes across it on "If not us"
 *   C4 us      → "It"                   behind a row of the south stand (D's people, cards on their laps), the
 *                                       north end beyond them: on "who?" they point at themselves, and the north
 *                                       end answers US
 *   C5 board   → "world"                the scoreboard three-quarter from the field (BOARD_ARC): the fixture's
 *                                       race line tips out, then NOT EASY. JUST EVERYONE. is pushed in over VS ·
 *                                       EVERYONE ALIVE on "miracle" (the lyric says "It doesn't take a miracle")
 *   C6 earth   → "live"                 the money shot from the west stand: the east stand flips into THE EARTH on
 *                                       "world", complete but for one card; one slow push toward the hole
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
/** C1 (9:16): the frame's foot on the board (board y, m): just above line1's keyline (its top 12.05 + 0.16) */
const CLOCK_FOOT = 12.3;
/** C2: on "when?" a hard cut from the clock to the board and the north end (WHEN?): the frame's fov (deg, at least
 *  `land`), its aim's height between the stand and the board, and how much wider it opens (a fraction of the fov)
 *  before it creeps in over the shot. (It was a 0.5 s whip zoom out from 2° to 27°: a snap zoom, the polish pass.)
 *  9:16 holds A's north framing and pushes in once from "when?" to "It" (C2, C3 and C4 one move: no restarts) */
const WHEN = { land: 27, tgtY: 30, creep: 0.04 };
/** C2 → C3: the cut comes this long after "If" (s) */
const LEAD2 = 0.2;
/** C3: the cut-in on the north end (fov deg) and the target's height */
const WHO_FOV = { land: 15, port: 30, tgtY: 20, drift: 0.6 };
/**
 * C3, 16:9: the tiers WHO? and US stand in on the north end (0 = the lower tier, 1 = the middle, 2 = the balcony),
 * as pre2's WHO_TIERS does on the far stand: across all three the fascia ran through the word's top (sweep 10,
 * round 8, the critic's row 12). 9:16 letters both in seat space and is untouched. `&sdwho1=0`: all three.
 */
const WHO1_TIERS = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdwho1') === '0'), bands: [0, 1] };
/** C3: WHO? wipes in this long after "If" (s); C4 starts this long before "who?"; US lands this long after it */
const WHO_AT = 0.06;
const US_CUT = 0.32;
const US_AT = 0.3;
/** C4: the row of D's people (south stand, band 1: sec 45 row 8, the four seats at the aisle end) and the camera
 *  standing in the aisle beside them, a little behind (m: out into the aisle, back, up from their eyes) */
const ROW = { sec: 45, row: 8, seats: [1, 2, 3, 4], fov: 46, pfov: 52 };
/** C4: the camera behind the row (from the row's middle: m east, m back, m up from their eyes) and its aim: the north
 *  end's picture turned this far toward the row (deg; the whole picture stays in frame) and pitched down (deg) */
const ROWCAM = { side: 2.2, back: 2.4, up: 0.9, yaw: 14, pitch: -5.5, pside: 0.15, pback: 3.2, pup: 1.4, ppitch: -12 };
/**
 * C5: the board three-quarter from the field's north-east, the home angle of every board shot in the film (b-cam
 * `boardArc`): where on the face the camera aims (board metres, y up from the face's foot), the lens, and the arc per
 * aspect (yaw degrees off square-on, the swing toward it, distance and push in m, how far below the aim), one slow
 * dolly in from "It" to "world"; the whole face and its clock in frame, the north stand under its foot (the lyric
 * sits there). Sweep 7's ninth pass: from a crane over the north end it read square-on, a flat insert
 */
const BOARD_ARC = {
  land: { y: 4.6, fov: 36, arc: { yaw: 22, swing: 2.5, dist: 52, push: 2, below: 5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/** C5: the fixture's race line tips out this long after "It" (s); NOT EASY lands this long before "miracle" (s) */
const MIRACLE_AT = 0.45;
const NOTEASY_LEAD = 0.05;
/** C6: the Earth on the east stand (globe centre lon/lat, disc radius as a fraction of the stand), its ripple (s) */
const EARTH = { lon0: 28, lat0: 16, r: 0.46, ripple: 0.55 };
/** C6: the money shot's aim below the picture's centre (m, so the sky above holds the lyric); from "world" to "live"
 *  one slow push toward YOUR hole: the fov narrows by `zoom` (a ratio) and the aim slides `toGap` of the way to the
 *  gap. (It was a crash zoom from 21° to 2.2° in half a second, the polish pass: the gap close that follows shows
 *  the empty seat itself.) */
const MONEY = { drop: -5.5, fov: 21, pfov: 40 };
const FIND = { zoom: 1.45, toGap: 0.5, pzoom: 1.25, ptoGap: 0.3 };
/** C7: the close on YOUR seat (seat coords: in front of it and above, looking down at the card) */
/** (from above and behind, over the row behind: you see the neighbours' backs and the backs of their cards, never a face) */
/** (sweep 7: at fov 40 / 54 the neighbours' near shoulders filled both thirds of the frame as two out-of-focus grey
 *  blobs; a tighter lens keeps the seat, its card and the row in front, the neighbours just at the edges. Reframes
 *  from further back or straight down failed: YOUR seat's own back hides the card from any eye behind and lower) */
const GAPCAM = { pos: new THREE.Vector3(0.05, 1.08, -0.36), ppos: new THREE.Vector3(0.04, 1.12, -0.3), tgt: new THREE.Vector3(0.0, 0.05, 0.06), fov: 29, pfov: 42, push: 0.18 };
/** C7–C8: YOUR neighbours (D's people; [row, seat] in sec 37), holding their Earth cards up */
const NEIGHBOURS: [number, number][] = [
  [12, 8],
  [12, 10],
  [11, 9],
  [11, 10],
];
/** C7–C8: each neighbour's look (sd-people `fanDef` variant). Sweep 9: the row in front, over whose shoulders the POV
 *  looks on "and that means you", were a cream beanie with the wearer's hair pushing through its side (a brown slot) and
 *  a black puffer whose raised sleeves read as stacked rings from above in 9:16: now a dark-red beanie over a green
 *  jumper (seat 9, in front of you) and a navy cap over a cream jumper (seat 10) */
const NEIGHBOUR_LOOK = [60, 71, 129, 113];
/** C7: the seat behind YOURS stays empty (the camera hangs over it) */
const BEHIND = seatIndex(37, 13, 9);
/** C8: the point of view: hands up (s from "means"), the pick (s from "means") and the lift (s from "you"), which
 *  overlap so the card travels in one flowing move (the seat card eases each itself); the cut after "you" (s). The
 *  head makes ONE eased tilt (min-jerk, `look`: s from "means" to s from "you") from `pitch0` / 9:16 `ppitch0` (deg: the
 *  card on the seat) to `pitch1` / 9:16 `ppitch1` (the card held up under the lyric, the far stand round it),
 *  finishing a beat after the card (the head follows it up) and resting before the cut. It was two stacked moves
 *  that whipped the lens up 60° in half a second (the polish pass), then one 51° tilt in 0.88 s (52 / 58 px a
 *  frame); round 3: 48° (9:16 41°) in 1.18 s, the card on the seat still whole in the first frame */
const POV = { liftLand: 0.72, handsIn: 0.22, pick: [-0.05, 0.55], lift: [-0.25, 0.3], fov: 66, pfov: 84, look: [0.0, 0.62], pitch0: -46, ppitch0: -44, pitch1: 2, ppitch1: -3 };
/** (sweep 10 round 3: it was 0.72: the card came to rest 0.42 s before the cut and the head 0.1 s, so the slip's
 *  SEAT 9 · YOU, the line's payoff, was never still long enough to read. The card now rests about 0.75 s) */
const POV_TAIL = 1.05;
/** C9: YOUR card flips up this long after the cut (s); the slow crane up and back (m) */
const LAST_CARD = 0.06;
const PULL = { back: 10, up: 7, lift: 4.5 };

// ---------------------------------------------------------------- state
let T: PreTimes;
let CT: CountTimes;
let W: CWorld;
let PIC: { when: Picture; who: Picture; us: Picture; earth: Picture };
/** 9:16's words in seat space (built in setup) */
let WORDS: Layer[] = [];
/** C4: B's fans next to the row camera's path (hidden in that shot: the lens would be inside them) */
let NEAR_CAM: number[] = [];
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

/** 9:16: C2 → C4 are one framing of the north end with one slow push, "when?" to "It" (so no shot restarts it) */
const northPushP = (t: number) => smooth(seg(t, T.when, T.it));

/** 9:16's clock shot: aimed so the frame's foot is at CLOCK_FOOT (board y), above the long rows the narrow frame
 *  would cut at its sides */
function clockAimP(fov: number) {
  const p = aislePos(0);
  const clock = W.board.world(BOARD.clock.x, BOARD.clock.y, 0);
  const foot = W.board.world(0, CLOCK_FOOT, 0);
  const d = foot.clone().sub(p);
  const eFoot = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const e = eFoot + THREE.MathUtils.degToRad(fov) / 2;
  const b = clock.clone().sub(p).setY(0).normalize();
  const dist = p.distanceTo(clock);
  return p.clone().add(V(b.x * Math.cos(e), Math.sin(e), b.z * Math.cos(e)).multiplyScalar(dist));
}

function camera(id: Shot, t: number, P: boolean): Cam {
  const south = cardsEye(NORTH_U.uc);
  const clock = W.board.world(BOARD.clock.x, BOARD.clock.y, 0);
  switch (id) {
    case 'clock': {
      // (9:16: from A's portrait camera in the south stand's balcony aisle, where the zoom out will land; tilted up so
      // the frame's foot sits just above the board's long rows: the clock and the TONIGHT plate only, the lyric over)
      const f = P ? CLOCK_FOV.port : CLOCK_FOV.land;
      const u = smooth(seg(t, T.start, T.when));
      const fov = f[0] + (f[1] - f[0]) * u;
      return { p: P ? aislePos(0) : south, tg: P ? clockAimP(fov) : clock, fov, ap: 0, near: 0.5 };
    }
    case 'when': {
      // the cut on "when?": the board and the north end whole (16:9 fitted from the platform; 9:16 A's framing,
      // pushing in once through C2–C4)
      const pv = P ? portraitView('north', northPushP(t)) : null;
      if (pv) return { p: pv.pos, tg: pv.target, fov: pv.fov, ap: pv.aperture, near: pv.near };
      const end = V(0, WHEN.tgtY, clock.z + 12);
      const fEnd = Math.max(WHEN.land, regionFov(W.cards, ST.NORTH, south, 16 / 9, 1.06, end));
      const fov = fEnd * (1 + WHEN.creep * (1 - smooth(seg(t, T.when, T.if2 + LEAD2))));
      return { p: south, tg: end, fov, ap: 0, near: 0.5 };
    }
    case 'who': {
      const u = smooth(seg(t, T.if2 + LEAD2, T.who));
      if (P) {
        const v = portraitView('north', northPushP(t));
        return { p: v.pos, tg: v.target, fov: v.fov, ap: v.aperture, near: v.near };
      }
      const tg = V(0, WHO_FOV.tgtY, -128);
      return { p: south, tg, fov: regionFov(W.cards, ST.NORTH, south, 16 / 9, 1.06, tg) * (1.04 - 0.04 * u), ap: 0, near: 0.5 };
    }
    case 'us': {
      // behind the row and to its east: their backs and pointing arms low in the frame, the north end's whole picture
      // across the top (16:9 turns toward the row; 9:16 looks straight over their heads at the slice)
      const u = smooth(seg(t, T.who - US_CUT, T.it));
      // 9:16 can't hold a row 3 m away and a stand 250 m away whole: it answers on the north end, framed whole (the
      // same push as C2–C3, no restart)
      if (P) {
        const v = portraitView('north', northPushP(t));
        return { p: v.pos, tg: v.target, fov: v.fov, ap: v.aperture, near: v.near };
      }
      const a = seatFrame(rowSeats[0]);
      const b = seatFrame(rowSeats[rowSeats.length - 1]);
      const mid = a.eye.clone().lerp(b.eye, 0.5);
      const p = mid
        .addScaledVector(a.right, P ? ROWCAM.pside : ROWCAM.side)
        .addScaledVector(a.facing, -(P ? ROWCAM.pback : ROWCAM.back) + 0.25 * u)
        .add(V(0, P ? ROWCAM.pup : ROWCAM.up, 0));
      const north = W.cards.regionCentre(ST.NORTH);
      const d = north.clone().sub(p);
      const yaw = Math.atan2(d.x, -d.z) + THREE.MathUtils.degToRad(P ? 0 : -ROWCAM.yaw);
      const el = Math.atan2(d.y, Math.hypot(d.x, d.z)) + THREE.MathUtils.degToRad(P ? ROWCAM.ppitch : ROWCAM.pitch);
      const tg = p.clone().add(V(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el)).multiplyScalar(20));
      return { p, tg, fov: P ? ROW.pfov : ROW.fov, ap: 0.004, focus: p.distanceTo(seatFrame(rowSeats[1]).eye), near: 0.05 };
    }
    case 'board': {
      const B = P ? BOARD_ARC.port : BOARD_ARC.land;
      const a = boardArc(W.board, { x: 0, y: B.y }, B.arc, smooth(seg(t, T.it, T.world)));
      return { p: a.pos, tg: a.target, fov: B.fov, ap: 0.0, near: 0.5 };
    }
    case 'earth': {
      const gap = seatFrame(GAP).cardSeated;
      const u = minJerk(seg(t, T.world, T.live));
      const pv = P ? portraitView('far') : null;
      const fov0 = pv ? pv.fov : MONEY.fov;
      const fov = fov0 / Math.pow(P ? FIND.pzoom : FIND.zoom, u);
      return { p: pv ? pv.pos : moneyEye(), tg: (pv ? pv.target : moneyTarget()).lerp(gap, (P ? FIND.ptoGap : FIND.toGap) * u), fov, ap: 0, near: 0.5 };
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
      // the way the seat faces (where the card is held up, centred: aiming at the far side's point turned the head
      // off the card and 9:16 cut its left edge), level, pitched by one min-jerk tilt from the seat to the far stand
      const fwd = f.facing.clone().setY(0).normalize();
      const k = minJerk(seg(t, T.means + POV.look[0], T.you + POV.look[1]));
      const p0 = P ? POV.ppitch0 : POV.pitch0;
      const pitch = THREE.MathUtils.degToRad(p0 + ((P ? POV.ppitch1 : POV.pitch1) - p0) * k);
      const dir = fwd.multiplyScalar(Math.cos(pitch)).add(V(0, Math.sin(pitch), 0));
      return { p: eye, tg: eye.clone().addScaledVector(dir, 10), fov: P ? POV.pfov : POV.fov, ap: 0.003, focus: eye.distanceTo(sc.cardCentre()), near: 0.03 };
    }
    case 'whole': {
      const u = smooth(seg(t, T.you + POV_TAIL, T.end + 0.5));
      if (P) {
        const v = portraitView('far', 1 - u);
        return { p: v.pos, tg: v.target, fov: v.fov, ap: v.aperture, near: v.near };
      }
      const eye = moneyEye();
      const tg = moneyTarget();
      const back = eye.clone().sub(tg).setY(0).normalize();
      return { p: eye.addScaledVector(back, PULL.back * u).add(V(0, PULL.up * u, 0)), tg, fov: P ? MONEY.pfov : MONEY.fov, ap: 0, near: 0.5 };
    }
  }
}

/** the seat card's pose in C7 (lying) and C8 (your hands) */
function seatPose(id: Shot, t: number, P: boolean) {
  if (id === 'gap') return { hands: 0 };
  if (id !== 'pov') return undefined;
  return {
    hands: seg(t, T.means - 0.05, T.means + POV.handsIn),
    pick: seg(t, T.means + POV.pick[0], T.means + POV.pick[1]),
    // 16:9: held a little lower, so the card's stencil stays under the lyric's two rows (sweep 8: they overlapped)
    lift: seg(t, T.you + POV.lift[0], T.you + POV.lift[1]) * (P ? 1 : POV.liftLand),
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
    // 9:16: each word lettered in seat space across the middle band, on its picture
    ...WORDS.filter((L) => L.t0 <= ft + 0.5),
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
  if (id === 'us') missing.push(...rowSeats, ...NEAR_CAM);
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
  // your own row's neighbours stay out of both (sweep 8: at C7's 60 cm their shoulders and raised arms were two huge
  // grey blobs either side of the card; the crowd reads from the row in front, cards up)
  if ((id === 'pov' || id === 'gap') && NEIGHBOURS[k][0] === 12) return null;
  return { seat: nSeats[k], sit: 1, card: 1, cardOn: true, look: bowlPoint(seatFrame(GAP).u + 0.5, 0.4), lookAmt: 0.3 };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = preTimes(ctx, 'pre1');
    ST = stands(ctx.cin.portrait);
    const P = ctx.cin.portrait;
    CT = countTimes(ctx.clock);
    W = await CWorld.create(ctx, 'pre1', { seatCard: true });
    PIC = {
      when: wordPic(W.cards, ST.NORTH, C_PRE1.when, { id: 'pre1/when', ink: INK.red, bg: INK.white, words: !P }),
      who: wordPic(W.cards, ST.NORTH, C_PRE1.who, { id: 'pre1/who', ink: INK.white, bg: INK.black, words: !P, bands: WHO1_TIERS.on && !P ? WHO1_TIERS.bands : undefined }),
      us: wordPic(W.cards, ST.NORTH, C_PRE1.us, { id: 'pre1/us', ink: INK.white, bg: INK.red, words: !P, bands: WHO1_TIERS.on && !P ? WHO1_TIERS.bands : undefined }),
      earth: earthPic(W.cards, ST.FAR_ROUND, { lon0: EARTH.lon0, lat0: EARTH.lat0, r: EARTH.r }),
    };
    if (P) {
      const N = ST.NORTH;
      const w = (t0: number, text: string, ink: number, flip: Layer['flip']): Layer => ({ t0, region: N, fn: seatWordFn(W.cards, N, 1, text, ink), flip, clean: true });
      WORDS = [
        w(T.when + 0.03, C_PRE1.when, INK.red, { kind: 'ripple', at: [0.5, 0.5], dur: 0.45 }),
        w(T.if2 + WHO_AT, C_PRE1.who, INK.white, { kind: 'wipe', dir: 'right', dur: 0.35 }),
        w(T.who + US_AT, C_PRE1.us, INK.white, { kind: 'ripple', at: [0.5, 0.5], dur: 0.35 }),
      ];
    }
    {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 4; k++) pts.push(camera('us', T.who - US_CUT + ((T.it - T.who + US_CUT) * k) / 4, P).p);
      NEAR_CAM = seatsNear(pts, 1.7);
    }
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
        opts: { variant: NEIGHBOUR_LOOK[k], card: { front: INK_HEX[nInks[k]] ?? SD.cardSea, back: SD.cardWhite }, seat: [37, r, s] as [number, number, number] },
      })),
    ]);
    // the board: the intro's fixture still up, the count before chorus 1; the clock spins to "when?"
    const B = W.board;
    const b = C_PRE1.board;
    B.set('head', b.head, { tone: 'yellow' }).set('line1', b.line1).set('line2', b.line2).set('nameL', b.watched).set('nameR', b.unwatched);
    B.count((t) => unwatchedAt(t, CT), T.start, T.end, 'numR');
    B.count((t) => SHARED.count.steps[0] - unwatchedAt(t, CT), T.start, T.end, 'numL');
    B.clock(T.when, { turns: SPIN.turns, dur: SPIN.dur });
    B.clear('line1', T.it + MIRACLE_AT);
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
    // (no handheld shake on YOUR card or the last card up: the lens holds; the flip carries it)
    const pos = c.p.clone();
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(c.tg), aperture: c.ap });
    W.update(cin, ctx, sub, {
      stadium: { near: c.near ?? 0.2 },
      cards: cardFrame(ft),
      board: { level: 1 },
      seat: seatPose(id, t, cin.portrait),
      people: (i) => personPose(i, id, t),
    });
    Object.assign(cin.grade, CARD_GRADE);
  },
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
    // the board (C5): on the north stand under the board's foot, as v1's questions (16:9 0.9: at 'low' the next
    // line's read-ahead lifted the sung line over the board's foot)
    if (id === 'board') return { ...RALLY, place: P ? 0.86 : 0.9 };
    if (id === 'earth' || id === 'whole') return { ...RALLY, place: 'high' };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
