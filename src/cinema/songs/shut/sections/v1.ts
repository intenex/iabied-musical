import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { A_V1 } from '../copy.ts';
import { Stadium, VIEWS, SEATS, type View } from '../../../heroes/sd-stadium.ts';
import { aisleView } from './a-cams.ts';
import { CardSection, INK, DOWN, CLEAR, CARD_GRADE, cardsEye, type Region, type Picture, type Layer } from '../../../heroes/sd-cards.ts';
import { paintWorld } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { seg, smooth, easeInOutCubic, hit, shake, lerp } from '../../../kit/anim.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { layoutOf, labs, ramp, horse, bandWords, wallWind, type Layout } from './a-pics.ts';

/**
 * V1 (≈20.26 → ≈40.24; builder A). THE NARRATOR, sung, over STOP-TIME (the stomp and the bass drop out in the bars
 * from 22.68, 26.71 and 30.74): the stomp bars flip pictures on the far stand, the bare bars belong to the
 * scoreboard. THE SORT: three easy fixes, each asked under THE FIX? and answered by the bowl's red NO; no reins; the
 * thesis across both stands; DIES; the map's first appearance.
 *   S1  → BARE1 (22.68)          THE LABS (far stand, the money shot): a skyline of AI labs (a chip-blue chip on every
 *                                one) flips in; "reckless" the middle one sends up red flares; "company" a red padlock
 *                                snaps shut on it; the others keep building (cranes swinging, floors going up a beat)
 *   S2  → Q1_OUT                 C's board: THE FIX? / CLOSE ONE RECKLESS LAB? landing on "lab"
 *   S3  → "it," − RAMP_LEAD       THE BOWL'S NO (from high over the near rim): the far stand a huge white NO on red,
 *                                the rest of the bowl red, on the stomp, held a bar
 *   S4  → "versus" + Q2_SLIP      THE RAMP (far stand): white hats and black hats racing up the same ramp, from both ends,
 *                                to the same banner (A_V1.finish); the white hats flash on "good"
 *   S5  → "bad" + Q2_OUT          C's board: LET THE GOOD GUYS WIN THE RACE? landing on "bad"
 *   S6  → "reins" − HORSE_IN      NO again, low from the track
 *   S7  → BARE3 (30.74)          THE HORSE (far stand, lower), in on "reins": galloping in four flip frames, its
 *                                blanket chip blue (AI), reins flying loose; both hats grab for them and miss
 *   S8  → "If"                   C's board: NOBODY CAN HOLD THE REINS / A MIND THAT SMART WON'T JUST DO WHAT ITS MAKERS
 *                                WANT
 *   S9  → REVERSE                THE THESIS (far stand, black): IF ANYONE, on "anyone" (balcony), ANYWHERE, on
 *                                "anywhere" (back of the lower tier), BUILDS IT, on "builds" (front)
 *   S10 → "It" (36.20)            the reverse (the near stand, from the far one): EVERYONE, on "everyone", EVERYWHERE,
 *                                on "everywhere", craning up and back over the far rim; DIES: on the crowd's "DIES!"
 *                                every card in the stadium black on one frame, held under the floodlights
 *   S12 → Q3_IN                  THE MAP (far stand): the black flips to the world in sea and land, one country walled
 *                                in red bricks
 *   S13 → Q3_OUT                 C's board: THE FIX? / BAN IT AT HOME? and IF IT'S LEGAL ANYWHERE, SOMEONE BUILDS IT THERE
 *   S14 → v1's end (≈40.24)       the map: "wall" the bricks rise; "off the air" the wind's streamlines cross every
 *                                border and the wall
 * Words: A_V1 (copy.ts). Times: a-time.ts › v1Times. Pictures: a-pics.ts and B's sd-map (paintWorld).
 */

// ---------------------------------------------------------------- tweakables
/** the far stand (east) and the near stand (west): u ranges, read straight from the opposite stand */
const FAR_U: [number, number] = [0.165, 0.335];
const NEAR_U: [number, number] = [0.665, 0.835];
/** the board's question lands this long before its word ends; the cut back to the stand comes this long after */
const Q1_OUT = 0.78;
const Q2_OUT = 0.82;
/** S3: the NO holds until this long before "flag"; S6: until this long before the sung "no" (the horse gallops in) */
const RAMP_LEAD = 0.06;
const HORSE_IN = 0.14;
/** the hats reach for the reins this long after "reins" (a beat after the horse gallops in) */
const REACH_AFTER = 0.26;
/** S4 runs this long past "versus" (so "good guys versus" is sung over the ramp; the question lands on "bad") */
const Q2_SLIP = 0.24;

/** S13: the board's map questions land on these words; the cut back to the map comes on "wall" − Q3_BACK */
const Q3_BACK = 0.12;
/** the money shot's framing (v aimed up the far stand, leaving sky for the lyric) and lens, per aspect */
const FARCAM = { v: 0.68, fov: 25, pfov: 52 };
/** S7: the horse from lower down (band 0 of the west stand) */
const HORSECAM = { fromV: 0.16, lift: 1.9, v: 0.58, fov: 25, pfov: 52 };
/** S4: the ramp from the balcony across (a touch higher) */
const RAMPCAM = { fromV: 0.78, lift: 1.8, v: 0.55, fov: 24, pfov: 52 };
/** S3: high over the near stand's rim, the far stand's NO square on and the red bowl round it; S6: from the track */
const NOCAM_HIGH = { fromV: 1.0, lift: 7, v: 0.42, fov: 34, pfov: 60 };
const NOCAM_LOW = { u: 0.75, back: 6, v: 0.46, fov: 30, pfov: 56 };
/** S10's crane end: high over the far stand's rim, the near stand square on across the field, the bowl round it */
const DIESCAM = { fromV: 0.95, lift: 9, v: 0.42, fov: 44, pfov: 66 };
/** the board's framing (C's view 'face'), fov per aspect */
const BOARDCAM = { fov: 29, pfov: 27, drop: 3.6, pdrop: 6 };
/** how long the rest of the bowl takes to lower its cards after DIES (s) */
const AFTER_DIES_DOWN = 1.1;

// ---------------------------------------------------------------- state
let st: Stadium;
let cards: CardSection;
let board: Scoreboard;
let FAR: Region;
let FARMAP: Region;
let NEAR: Region;
let lay: Layout;
let layMap: Layout;
let layNear: Layout;
let T: V1Times;
const cache = new Map<string, Picture>();
let noPic: Picture;
let thesisFar: Picture[];
let thesisNear: Picture[];
let world: Picture;
let LAYERS: Layer[] = [];

const inU = (i: number, r: [number, number]) => SEATS.u[i] >= r[0] && SEATS.u[i] <= r[1];

function cached(key: string, make: () => Picture) {
  let p = cache.get(key);
  if (!p) cache.set(key, (p = make()));
  return p;
}
/** frame index: how many of the times are ≤ t */
const count = (ts: number[], t: number) => ts.reduce((n, x) => n + (t >= x ? 1 : 0), 0);

function labsPic(t: number) {
  const phase = t >= T.lab - 0.5 ? 'build' : t >= T.company ? 'lock' : t >= T.reckless ? 'flares' : 'skyline';
  const beats = T.beats(T.reckless, 12);
  const k = phase === 'build' ? count(T.beats(T.lab - 0.5, 8), t) - 1 : count(beats, t);
  return cached(`labs|${phase}|${k}`, () => cards.picture(FAR, (p) => labs(p, lay, { phase, k })));
}
function rampPic(t: number) {
  const k = count(T.beats(T.it2, 10), t);
  const flash = t >= T.good && t < T.versus ? 'white' : t >= T.bad && t < T.bad + 0.5 ? 'black' : undefined;
  return cached(`ramp|${k}|${flash}`, () => cards.picture(FAR, (p) => ramp(p, lay, { k, bannerText: A_V1.finish, flash })));
}
function horsePic(t: number) {
  // two gallop frames a beat
  const halves = T.beats(T.reins - HORSE_IN, 10).flatMap((b, i, a) => (a[i + 1] ? [b, (b + a[i + 1]) / 2] : [b]));
  const k = count(halves, t);
  const reach = t >= T.reins + REACH_AFTER && t < T.grab + 0.4;
  return cached(`horse|${k % 4}|${reach}`, () => cards.picture(FAR, (p) => horse(p, lay, { k, reach, blanket: A_V1.horse })));
}
function mapPic(t: number) {
  const wall = t < T.it6 + 0.25 ? 0.35 : t < T.wall ? 0.6 : 1;
  const wind = t < T.off ? -1 : count(T.beats(T.off, 8), t);
  return cached(`map|${wall}|${wind}`, () => {
    const p = world.clone();
    wallWind(p, layMap, { wall, wind });
    return p;
  });
}

/** which shot is on screen at frame time ft */
function shotAt(ft: number) {
  const [b1, b2, b3] = T.bare;
  if (ft < b1) return 1;
  if (ft < T.lab + Q1_OUT) return 2;
  if (ft < T.it2 - RAMP_LEAD) return 3;
  if (ft < T.versus + Q2_SLIP) return 4;
  if (ft < T.bad + Q2_OUT) return 5;
  if (ft < T.reins - HORSE_IN) return 6;
  if (ft < b3) return 7;
  if (ft < T.if4) return 8;
  if (ft < T.everyone - 0.3) return 9;
  if (ft < T.it6) return 10;
  if (ft < T.problem - 0.35) return 12;
  if (ft < T.wall - Q3_BACK) return 13;
  return 14;
}
const BOARD_SHOTS = new Set([2, 5, 8, 13]);

function farView(portrait: boolean, k: number, o: { fromV?: number; lift?: number; v?: number; fov?: number; pfov?: number; u?: number } = {}): View {
  const fov = (portrait ? o.pfov ?? FARCAM.pfov : o.fov ?? FARCAM.fov) - 2 * k;
  if (portrait) return aisleView(o.u ?? 0.25, o.v ?? FARCAM.v, fov);
  return VIEWS.opposite({ u: o.u ?? 0.25, v: o.v ?? FARCAM.v, portrait, fov, from: o.fromV !== undefined ? { v: o.fromV, lift: o.lift } : undefined });
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v1Times(ctx);
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    FAR = { u0: FAR_U[0], u1: FAR_U[1], from: cardsEye(0.25), name: 'a-v1-far' };
    FARMAP = { u0: FAR_U[0], u1: FAR_U[1], from: cardsEye(0.25), gaps: false, name: 'a-v1-far-map' };
    NEAR = { u0: NEAR_U[0], u1: NEAR_U[1], from: cardsEye(0.75), name: 'a-v1-near' };
    lay = layoutOf(cards, FAR);
    layMap = layoutOf(cards, FARMAP);
    layNear = layoutOf(cards, NEAR);
    noPic = cards.picture(FAR, (p) => p.fill(INK.red).text(A_V1.no, { x: p.w * 0.12, y: 0, w: p.w * 0.76, h: p.h }, INK.white, { id: 'v1/no' }));
    // the thesis, one band per phrase ("IF ANYONE," / "ANYWHERE," / "BUILDS IT,"; "EVERYONE," / "EVERYWHERE,")
    const ifParts = A_V1.thesisIf.split(/(?<=,) /);
    const thenParts = A_V1.thesisThen.split(/(?<=,) /);
    thesisFar = ifParts.map((w, i) => cards.picture(FAR, (p) => bandWords(p, lay, 2 - i, w, INK.black, `v1/thesis-if-${i}`)));
    thesisNear = thenParts.map((w, i) => cards.picture(NEAR, (p) => bandWords(p, layNear, 2 - i, w, INK.black, `v1/thesis-then-${i}`)));
    world = cards.picture(FARMAP, (p) => paintWorld(p));
    // C's board: the three questions under THE FIX?, the reins, the map's caption
    board = new Scoreboard({ id: 'shut/v1', env: ctx.cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    board.drop('head', A_V1.head, T.bare[0] + 0.25);
    board.drop('line1', A_V1.lab, T.lab, { stagger: 0.16 });
    board.drop('line1', A_V1.goodGuys, T.bad, { stagger: 0.14 });
    board.clear('head', T.bare[2] - 0.2);
    board.slide('line1', A_V1.reins, T.anyone3);
    board.drop('cap', A_V1.reinsWhy, T.grab, { stagger: 0.07 });
    board.clear('cap', T.dies);
    board.clear('line1', T.dies);
    board.drop('head', A_V1.head, T.it6 + 0.5);
    board.drop('line1', A_V1.home, T.problem, { stagger: 0.16 });
    board.drop('cap', A_V1.air, T.problem + 0.75, { stagger: 0.06 });
    // the stunt program (built once: the shared card section recomputes when this array changes)
    LAYERS = [
      // S1: the labs flip in left to right; flares, the padlock and the cranes on their words
      { t0: T.its - 0.1, region: FAR, picture: (tt) => labsPic(tt), flip: { kind: 'wipe', dir: 'right', dur: 0.5 }, clean: true },
      // S3: the bowl's NO on the stomp: the far stand's white NO on red, everyone else red
      { t0: T.noLab, region: FAR, picture: noPic, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.32 }, clean: true },
      { t0: T.noLab, fn: (i) => (inU(i, FAR_U) ? CLEAR : INK.red), flip: { kind: 'round', from: 0.25, dur: 0.4, both: true } },
      // S4: the ramp; the rest of the bowl lowers its cards
      { t0: T.it2 - RAMP_LEAD, region: FAR, picture: (tt) => rampPic(tt), flip: { kind: 'ripple', at: [0.5, 0.15], dur: 0.4 }, clean: true },
      { t0: T.it2, fn: (i) => (inU(i, FAR_U) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: 0.6 } },
      // S6: NO again
      { t0: T.noGood, region: FAR, picture: noPic, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.3 }, clean: true },
      { t0: T.noGood, fn: (i) => (inU(i, FAR_U) ? CLEAR : INK.red), flip: { kind: 'round', from: 0.25, dur: 0.4, both: true } },
      // S7: the horse gallops in; the rest lowers
      { t0: T.reins - HORSE_IN - 0.08, region: FAR, picture: (tt) => horsePic(tt), flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      { t0: T.reins - HORSE_IN, fn: (i) => (inU(i, FAR_U) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: 0.6 } },
      // S9: the thesis: the far stand white paper, then a phrase per band on its word (black)
      { t0: T.if4 - 0.05, region: FAR, ink: INK.white, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.2 } },
      { t0: T.anyone, region: FAR, picture: thesisFar[0], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      { t0: T.anywhere, region: FAR, picture: thesisFar[1], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      { t0: T.builds, region: FAR, picture: thesisFar[2], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      // S10: the near stand white, "EVERYONE," then "EVERYWHERE,"
      { t0: T.everyone - 0.45, region: NEAR, ink: INK.white, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.2 } },
      { t0: T.everyone, region: NEAR, picture: thesisNear[0], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      { t0: T.everywhere, region: NEAR, picture: thesisNear[1], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
      // S11: DIES: every card in the stadium black, on one frame
      { t0: T.dies, ink: INK.black, flip: { kind: 'cut', jitter: 0 }, tight: true, clean: true },
      // S12: the far stand becomes the map; the rest of the bowl lowers its cards
      { t0: T.it6, region: FARMAP, picture: (tt) => mapPic(tt), flip: { kind: 'ripple', at: [0.68, 0.32], dur: 0.6 }, clean: true },
      { t0: T.diesEnd + 0.2, fn: (i) => (inU(i, FAR_U) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: AFTER_DIES_DOWN } },
    ];
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const portrait = cin.portrait;
    st.attach(ctx.group);
    cards.attach(ctx.group);
    const shot = shotAt(ft);
    const [b1, b2, b3] = T.bare;
    let v: View;
    let kick = 0;
    switch (shot) {
      case 1:
        v = farView(portrait, easeInOutCubic(seg(t, T.its - 0.12, b1)));
        break;
      case 5:
      case 2:
      case 8:
      case 13: {
        const t0 = shot === 2 ? b1 : shot === 5 ? T.versus + Q2_SLIP : shot === 8 ? b3 : T.problem - 0.35;
        const k = easeInOutCubic(seg(t, t0, t0 + 1.8));
        const b = board.view('face', portrait, (portrait ? BOARDCAM.pfov : BOARDCAM.fov) - 2 * k);
        const drop = new THREE.Vector3(0, -(portrait ? BOARDCAM.pdrop : BOARDCAM.drop), 0);
        v = { pos: b.pos.clone().add(drop), target: b.target.clone().add(drop), fov: b.fov, focus: b.pos.distanceTo(b.target), near: 0.5 };
        break;
      }
      case 3: {
        const k = easeInOutCubic(seg(t, T.lab + Q1_OUT, T.it2));
        v = VIEWS.opposite({ u: 0.25, v: NOCAM_HIGH.v, portrait, fov: (portrait ? NOCAM_HIGH.pfov : NOCAM_HIGH.fov) - 4 * k, from: { v: NOCAM_HIGH.fromV, lift: NOCAM_HIGH.lift } });
        kick = hit(t, T.noLab, 0.25);
        break;
      }
      case 4:
        v = farView(portrait, easeInOutCubic(seg(t, T.it2, T.versus + Q2_SLIP)), { fromV: RAMPCAM.fromV, lift: RAMPCAM.lift, v: RAMPCAM.v, fov: RAMPCAM.fov, pfov: RAMPCAM.pfov });
        break;
      case 6: {
        const p = VIEWS.pitchside(NOCAM_LOW.u, { v: NOCAM_LOW.v, back: NOCAM_LOW.back, portrait, fov: portrait ? NOCAM_LOW.pfov : NOCAM_LOW.fov });
        // the track camera turns round to the far stand
        v = VIEWS.opposite({ u: 0.25, v: 0.5, portrait, fov: portrait ? NOCAM_LOW.pfov : NOCAM_LOW.fov, from: { v: 0, lift: 0 } });
        v.pos.copy(p.pos);
        v.focus = v.pos.distanceTo(v.target);
        kick = hit(t, T.noGood, 0.25);
        break;
      }
      case 7:
        v = farView(portrait, easeInOutCubic(seg(t, T.reins - HORSE_IN, b3)), { fromV: HORSECAM.fromV, lift: HORSECAM.lift, v: HORSECAM.v, fov: HORSECAM.fov, pfov: HORSECAM.pfov });
        break;
      case 9:
        v = farView(portrait, easeInOutCubic(seg(t, T.if4, T.everyone - 0.3)));
        break;
      case 10: {
        // the reverse: from the far stand's platform at the near stand, then craning up and back over the rim on
        // "everywhere" so the whole bowl is in frame when it goes black
        const k = easeInOutCubic(seg(t, T.everywhere - 0.1, T.dies - 0.05));
        const a = farView(portrait, 0, { u: 0.75 });
        const b = VIEWS.opposite({ u: 0.75, v: DIESCAM.v, portrait, fov: portrait ? DIESCAM.pfov : DIESCAM.fov, from: { v: DIESCAM.fromV, lift: DIESCAM.lift } });
        v = { pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), fov: lerp(a.fov, b.fov, k), focus: 0, near: 0.5 };
        kick = 0.6 * hit(t, T.dies, 0.3);
        break;
      }
      default:
        v = farView(portrait, easeInOutCubic(seg(t, shot === 12 ? T.it6 : T.wall - Q3_BACK, shot === 12 ? T.problem : T.end)), { v: 0.5 });
    }
    const pos = v.pos.clone().add(shake(t, 0.18 * kick, 7));
    const ap = (v as View & { aperture?: number }).aperture ?? 0;
    cin.shot(pos, v.target, { fov: v.fov, aperture: ap, focus: ap ? v.focus : undefined });
    st.pose(cin, t, { near: v.near });

    cards.update(cin, sub, { base: DOWN, layers: LAYERS });
    board.update(t, { floods: 1, windows: [0, 0] });

    Object.assign(cin.grade, CARD_GRADE);
    if (BOARD_SHOTS.has(shot)) {
      cin.grade.exposure = 0.9;
      cin.grade.bloom = 0.25;
    }
    cin.grade.vignette = 0.4;
    cin.grade.grain = 0.05;
  },

  lyrics(ctx: SectionCtx, t: number) {
    const s = shotAt(t);
    const p = ctx.cin.portrait;
    if (BOARD_SHOTS.has(s)) return { ...RALLY, place: p ? 0.86 : 0.9 };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
