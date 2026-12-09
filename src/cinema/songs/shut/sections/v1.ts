import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { A_V1 } from '../copy.ts';
import { Stadium, VIEWS, SEATS, type View } from '../../../heroes/sd-stadium.ts';
import { eye, aislePos, framed, farSpan, nearSpan } from './a-cams.ts';
import { CardSection, INK, DOWN, CLEAR, CARD_GRADE, cardsEye, type Region, type Picture, type Layer } from '../../../heroes/sd-cards.ts';
import { setPool } from '../../../heroes/sd-stadium-light.ts';
import { paintWorld, type WorldOpts } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { layoutOf, labs, ramp, horse, bandWords, bandLines, wallWind, BANNER_BOLD, bannerText, bannerInkP, type Layout } from './a-pics.ts';
import { seatWords, seatLine, bandSeatWords, markSplits, typeGroup, typeStep, TYPE_SEATS, TYPE_WEIGHT } from './a-font.ts';
import { boardArc } from './b-cam.ts';

/**
 * V1 (≈20.26 → ≈40.24; builder A). THE NARRATOR, sung, over STOP-TIME (the stomp and the bass drop out in the bars
 * from 22.68, 26.71 and 30.74): the stomp bars flip pictures on the far stand, the bare bars belong to the
 * scoreboard. THE SORT: three easy fixes, each asked under THE FIX? and answered by the bowl's red NO; no reins; the
 * thesis across both stands; DIES; the map's first appearance.
 *   S1  → BARE1 (22.68)          THE LABS (far stand, the money shot): a skyline of AI labs (a chip-blue chip on every
 *                                one) flips in; "reckless" the middle one sends up red flares; "company" a red padlock
 *                                snaps shut on it; the others keep building (cranes swinging, floors going up a beat)
 *   S2  → Q1_OUT                 C's board: THE FIX? / CLOSE ONE RECKLESS LAB? landing on "lab"
 *   S3  → "it," − RAMP_LEAD       THE BOWL'S NO (the ramp's camera, pushing in): the far stand a huge white NO on red,
 *                                the rest of the bowl red, on the stomp, held a bar
 *   S4  → "versus" + Q2_SLIP      THE RAMP (far stand, the same camera and push as S3: only the cards change): white hats and black hats racing up the same ramp, from both ends,
 *                                to the same banner (A_V1.finish); the white hats flash on "good"
 *   S5  → "bad" + Q2_OUT          C's board: LET THE GOOD GUYS WIN THE RACE? landing on "bad"
 *   S6  → "reins" − HORSE_IN      NO again (the horse's camera, pushing in)
 *   S7  → BARE3 (30.74)          THE HORSE (far stand, lower; S6's camera and push), in on "reins": galloping in four flip frames, its
 *                                blanket chip blue (AI), reins flying loose; both hats grab for them and miss
 *   S8  → "If"                   C's board: NOBODY CAN HOLD THE REINS / A MIND THAT SMART WON'T JUST DO WHAT ITS MAKERS
 *                                WANT
 *   S9  → REVERSE                THE THESIS (far stand, black): IF ANYONE, on "anyone" (balcony), ANYWHERE, on
 *                                "anywhere" (back of the lower tier), BUILDS IT, on "builds" (front)
 *   S10 → "DIES!"                 the reverse (the near stand, held still from the far stand): EVERYONE, on "everyone",
 *                                EVERYWHERE, on "everywhere"
 *   S11 → "It" (36.20)            DIES: a hard cut on the crowd's "DIES!" to high over the far rim, the whole bowl, and
 *                                every card in the stadium black on that one frame, held under the floodlights
 *   S12 → Q3_IN                  THE MAP (far stand): the black flips to the world in sea and land, one country walled
 *                                in red bricks
 *   S13 → Q3_OUT                 C's board: THE FIX? / BAN IT AT HOME? and IF IT'S LEGAL ANYWHERE, SOMEONE BUILDS IT THERE
 *   S14 → v1's end (≈40.24)       the map: "wall" the bricks rise; "off the air" the wind's streamlines cross every
 *                                border and the wall
 * Words: A_V1 (copy.ts). Times: a-time.ts › v1Times. Pictures: a-pics.ts and B's sd-map (paintWorld).
 */

// ---------------------------------------------------------------- tweakables
/** the board's question lands this long before its word ends; the cut back to the stand comes this long after */
const Q1_OUT = 0.78;
const Q2_OUT = 0.82;
/** S3: the NO holds until this long before "it,"; S6: until this long before "reins" (the horse gallops in) */
const RAMP_LEAD = 0.06;
const HORSE_IN = 0.14;
/** the hats reach for the reins this long after "reins" (a beat after the horse gallops in) */
const REACH_AFTER = 0.26;
/** S4 runs this long past "versus" (so "good guys versus" is sung over the ramp; the question lands on "bad") */
const Q2_SLIP = 0.24;
/** S13: the board's map questions land on these words; the cut back to the map comes on "wall" − Q3_BACK */
const Q3_BACK = 0.12;
/** S12 -> S13: the cut from the Earth on the stand to the board comes this long before "problem", and S12's slow push
 *  rests on that cut (round 3, the camera probe: the push ran on to "problem", so the cut came mid-move, 2.7 / 4.9 px
 *  a frame in 16:9 / 9:16) */
const EARTH_CUT = 0.35;
/** where each stand shot's camera stands (16:9: the opposite stand at this v, this lift over the seats; 9:16 is
 *  always the aisle camera across from the picture); every shot frames the whole picture (a-cams › framed).
 *  Each NO and the picture after it share ONE camera and one slow push (S3 + S4 on `ramp`, S6 + S7 on `horse`): two
 *  near-identical framings cut together read as a jump (the polish pass), so the cards change and the lens holds */
const CAM = {
  money: { v: 0.36, lift: 2.2 },
  ramp: { v: 0.78, lift: 1.8 },
  horse: { v: 0.16, lift: 1.9 },
};
/** S11 DIES: S10's camera with no cut; the lens narrows by this share over the word (sweep 8: the cut to a high wide of a
 *  dark-grey bowl with a small chip over it was the film's punchline thrown away) */
const DIES_PUSH = 0.018;
/** the word's side margins (a share of the stand's width), and the banks narrowed onto it, the bowl round it dark */
const DIES_WORD = { x: 0.03, pInset: 1, pStretch: 3 };
/** 9:16 letters DIES! inside the middle tier alone (`pInset` rows clear of its top and bottom, widened up to `pStretch`
 *  to the slice's width). Fitted to the whole slice the word was a row or two taller than the tier, and the walkway
 *  over it has no seats: the D lost its top bar and read UIES! (round 4). `&sddies=0` shows that fit */
const DIES_TIER_P = typeof location === 'undefined' || new URLSearchParams(location.search).get('sddies') !== '0';
const DIES_POOL = { inner: 0.55, outer: 1.3, floor: 0.08 };
/**
 * the board's questions (S2, S5, S8, S13): where on the face the camera aims (board metres, y up from the face's
 * foot), the lens per aspect, and its three-quarter arc from the field's north-east (b-cam `boardArc`: yaw degrees
 * off square-on, the swing toward it, distance and push in m, how far below the aim; per aspect), one slow dolly in
 * over `BOARD_PUSH` s from the cut. The same home angle as THE COUNT's board in the choruses. Sweep 7's eighth pass:
 * square-on with a 2° zoom it read as a flat insert pasted over the stand (9:16: a small board in a big frame)
 */
const BOARDCAM = {
  /** 16:9 aims lower and wider than the choruses' face so the clock stays in and the two-row lyric sits on the stand
   *  under the board's foot (at the choruses' y 6.6 / 32° it ran over the caption row) */
  land: { y: 4.6, fov: 36, arc: { yaw: 22, swing: 2.5, dist: 52, push: 2, below: 5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/** the board shots' dolly runs this long from the cut (s) */
const BOARD_PUSH = 1.8;
/** the rest of the bowl lifts blank cards this long after "everywhere" (all up before DIES) */
const EVERY_UP = 0.05;
/**
 * DIES: every card in the stadium shows black whole on the cut's first frame (the first frame time at "DIES!" minus
 * this lead; 0 = the cut's frame), a `snap` flip with no turn. (It was a turn started 0.07 s early, which showed the
 * near stand's cards half-turned on the frame before the cut: a one-frame dim, the cut-frame audit's 35.267)
 */
const DIES_EDGE = 0;
/** how long the rest of the bowl takes to lower its cards after DIES (s) */
const AFTER_DIES_DOWN = 1.1;
/** S9/S10: the thesis stunt set letter by letter round the stands' aisles and tunnel mouths, as a stunt designer
 *  would (a-pics › stuntLine, its spacing LINE; 9:16 a-font › seatLine, SEAT_LINE): no letter split or eaten, the
 *  aisles in the word gaps and at copy.ts's A_V1.thesisSplits first (sweep 2026-10-30 #4: "IF A▮NVONE",
 *  "ANYWHER E"). false = the squeezed layout of before (aisles run through letters as gaps) */
const THESIS_LETTERS = true;
/** S9/S10 in 16:9: where the stand's top sits in the frame (a-cams FRAME.top's share of the half-height above the
 *  centre). The thesis is one long sung line in two lyric rows over the stand, and at FRAME.top (0.5) the second row
 *  ("THEN EVERYONE, EVERYWHERE...") covered the top of the balcony's words (IF ANYONE, EVERYONE) while they flipped in;
 *  this sits the stand under both rows */
const THESIS_TOP = 0.42;
/** S4 (the ramp) in 16:9: the same for its two-row line, whose second row ("NOT GOOD GUYS VERSUS BAD") sat on the
 *  banner's top edge at FRAME.top (round 4) */
const RAMP_TOP = 0.4;
/** 9:16's (a-cams FRAME.ptop is 0.56: the line's second row touched the banner's frame) */
const RAMP_TOP_P = 0.5;
/** the map's window of the world per aspect (9:16 shows the old world round the walled country, at true shape) */
const MAP_WIN: { l: WorldOpts; p: WorldOpts } = { l: {}, p: { lon0: -15, lon1: 125, lat0: 70, lat1: -38 } };

// ---------------------------------------------------------------- state
let st: Stadium;
let cards: CardSection;
let board: Scoreboard;
let T: V1Times;

/** frame index: how many of the times are ≤ t */
const count = (ts: number[], t: number) => ts.reduce((n, x) => n + (t >= x ? 1 : 0), 0);

/** the stunt program per aspect (9:16 re-flows every picture into the narrower slice it sees): built on first use */
interface Stunt {
  layers: Layer[];
}
const stunts = new Map<boolean, Stunt>();
function stunt(portrait: boolean): Stunt {
  const have = stunts.get(portrait);
  if (have) return have;
  const tag = portrait ? 'p' : 'l';
  const span = farSpan(portrait);
  const nspan = nearSpan(portrait);
  const FAR: Region = { u0: span[0], u1: span[1], from: eye(portrait, 0.25), name: `v1-far-${tag}` };
  const FARMAP: Region = { u0: span[0], u1: span[1], from: eye(portrait, 0.25), gaps: false, name: `v1-far-map-${tag}` };
  const NEAR: Region = { u0: nspan[0], u1: nspan[1], from: eye(portrait, 0.75), name: `v1-near-${tag}` };
  const lay = layoutOf(cards, FAR);
  const layMap = layoutOf(cards, FARMAP);
  const layNear = layoutOf(cards, NEAR);
  const win = portrait ? MAP_WIN.p : MAP_WIN.l;
  const cache = new Map<string, Picture>();
  const cached = (key: string, make: () => Picture) => {
    let p = cache.get(key);
    if (!p) cache.set(key, (p = make()));
    return p;
  };
  const noPic = cards.picture(FAR, (p) => p.fill(INK.red).text(A_V1.no, { x: p.w * 0.12, y: 0, w: p.w * 0.76, h: p.h }, INK.white, { id: 'v1/no' }));
  const diesPic = cards.picture(NEAR, (p) => {
    const tier = portrait && DIES_TIER_P;
    const y0 = tier ? layNear.band[1][0] / layNear.aspect + DIES_WORD.pInset : 0;
    const y1 = tier ? layNear.band[1][1] / layNear.aspect - DIES_WORD.pInset : p.h;
    // a Japanese or Chinese word takes the weight its rows can carry (a-font › TYPE_WEIGHT: 都 and ぬ closed up at 900)
    const tw = typeStep(A_V1.diesBig, (y1 - y0) * 0.8, p.aspect * TYPE_WEIGHT.wide);
    return p.fill(INK.black).text(A_V1.diesBig, { x: p.w * DIES_WORD.x, y: y0, w: p.w * (1 - 2 * DIES_WORD.x), h: y1 - y0 }, INK.red, { id: 'v1/dies', block: false, ...(tier ? { stretch: DIES_WORD.pStretch } : {}), ...(tw ? { weight: tw.weight, threshold: tw.threshold } : {}) });
  });
  // the thesis, one band per phrase ("IF ANYONE," / "ANYWHERE," / "BUILDS IT,"; "EVERYONE," / "EVERYWHERE,"), set
  // letter by letter round the aisles (a-pics › stuntLine; the aisles go to the word gaps and A_V1.thesisSplits first)
  // (the trailing commas dropped when set letter by letter: the lyric carries the punctuation, and their cards are
  // better spent dodging the aisles)
  const phrase = (w: string) => markSplits(THESIS_LETTERS ? w.replace(/[,.，、]$/, '') : w, A_V1.thesisSplits);
  // a phrase a band, split at the commas (a Japanese or Chinese translation's 、 and ， too: sweep 9, zh-Hans's whole
  // line in one band was too long for 9:16's seats and came out blank)
  const parts = (s: string) => s.split(/(?<=,) |(?<=[，、])/).filter((w) => w.trim());
  const ifParts = parts(A_V1.thesisIf).map(phrase);
  const thenParts = parts(A_V1.thesisThen).map(phrase);
  // a Japanese or Chinese thesis keeps one weight through its three bands (a-font › TYPE_WEIGHT, typeGroup)
  const farLines = bandLines(lay, ifParts, (i) => 2 - i);
  const nearLines = bandLines(layNear, thenParts, (i) => 2 - i);
  const thesisFar = ifParts.map((w, i) => cards.picture(FAR, (p) => typeGroup(farLines, () => bandWords(p, lay, 2 - i, w, INK.black, `v1/thesis-if-${i}`, { letters: THESIS_LETTERS }))));
  const thesisNear = thenParts.map((w, i) => cards.picture(NEAR, (p) => typeGroup(nearLines, () => bandWords(p, layNear, 2 - i, w, INK.black, `v1/thesis-then-${i}`, { letters: THESIS_LETTERS }))));
  // 9:16: the thesis lettered in seat space (one card per stroke in every row, the aisles between letters: a-font ›
  // seatLine spaced round the aisles, or seatWords as before), the trailing comma dropped
  const seatThesis = (R: Region, parts: string[]) => {
    const acc = { rowOf: (x: number) => Math.round(SEATS.v[x] * 84), uOf: (x: number) => SEATS.u[x], secOf: (x: number) => SEATS.sec[x] };
    const bandSeats = parts.map((_, i) => Array.from(cards.regionMap(R).idx).filter((x) => SEATS.band[x] === 2 - i));
    const plain = parts.map((w) => w.replace(/[,.，、]$/, ''));
    // one weight through the three bands (as a-font › typeSeats measures a line: its ink 0.8 of the band's rows less two)
    const lines = plain.map((text, i) => ({ text, rows: (new Set(bandSeats[i].map(acc.rowOf)).size - 2) * 0.8, across: (TYPE_SEATS.row * 0.9) / 0.8 }));
    return parts.map((_, i) => {
      const m = typeGroup(lines, () => (THESIS_LETTERS ? seatLine(bandSeats[i], plain[i], INK.black, acc) : seatWords(bandSeats[i], plain[i].replace(/\|/g, ''), INK.black, acc)));
      return (x: number) => m.get(x) ?? CLEAR;
    });
  };
  const thesisFarFn = portrait ? seatThesis(FAR, ifParts) : null;
  const thesisNearFn = portrait ? seatThesis(NEAR, thenParts) : null;
  const word = (R: Region, pics: Picture[], fns: ((x: number) => number)[] | null, k: number, t0: number): Layer =>
    fns ? { t0, region: R, fn: fns[k], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true } : { t0, region: R, picture: pics[k], flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true };
  const world = cards.picture(FARMAP, (p) => paintWorld(p, undefined, win));
  const labsPic = (t: number) => {
    const phase = t >= T.lab - 0.5 ? 'build' : t >= T.company ? 'lock' : t >= T.reckless ? 'flares' : 'skyline';
    const k = phase === 'build' ? count(T.beats(T.lab - 0.5, 8), t) - 1 : count(T.beats(T.reckless, 12), t);
    return cached(`labs|${phase}|${k}`, () => cards.picture(FAR, (p) => labs(p, lay, { phase, k })));
  };
  const rampPic = (t: number) => {
    const k = count(T.beats(T.it2, 10), t);
    const flash = t >= T.good && t < T.versus ? 'white' : t >= T.bad && t < T.bad + 0.5 ? 'black' : undefined;
    return cached(`ramp|${k}|${flash}`, () => cards.picture(FAR, (p) => ramp(p, lay, { k, bannerText: bannerText(A_V1.finish, A_V1.finishShort, portrait), flash })));
  };
  const horsePic = (t: number) => {
    // two gallop frames a beat
    const halves = T.beats(T.reins - HORSE_IN, 10).flatMap((b, i, a) => (a[i + 1] ? [b, (b + a[i + 1]) / 2] : [b]));
    const k = count(halves, t);
    const reach = t >= T.reins + REACH_AFTER && t < T.grab + 0.4;
    return cached(`horse|${k % 4}|${reach}`, () => cards.picture(FAR, (p) => horse(p, lay, { k, reach, blanket: A_V1.horse })));
  };
  const mapPic = (t: number) => {
    const wall = t < T.it6 + 0.25 ? 0.35 : t < T.wall ? 0.6 : 1;
    const wind = t < T.off ? -1 : count(T.beats(T.off, 8), t);
    return cached(`map|${wall}|${wind}`, () => {
      const p = world.clone();
      wallWind(p, layMap, { wall, wind, win });
      return p;
    });
  };
  const inFar = (i: number) => SEATS.u[i] >= span[0] && SEATS.u[i] <= span[1];
  const inNear = (i: number) => SEATS.u[i] >= nspan[0] && SEATS.u[i] <= nspan[1];
  const layers: Layer[] = [
    // S1: the labs flip in left to right; flares, the padlock and the cranes on their words
    { t0: T.its - 0.1, region: FAR, picture: labsPic, flip: { kind: 'wipe', dir: 'right', dur: 0.5 }, clean: true },
    // S3: the bowl's NO on the stomp: the far stand's white NO on red, everyone else red
    { t0: T.noLab, region: FAR, picture: noPic, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.32 }, clean: true },
    { t0: T.noLab, fn: (i) => (inFar(i) ? CLEAR : INK.red), flip: { kind: 'round', from: 0.25, dur: 0.4, both: true } },
    // S4: the ramp; the rest of the bowl lowers its cards
    { t0: T.it2 - RAMP_LEAD, region: FAR, picture: rampPic, flip: { kind: 'ripple', at: [0.5, 0.15], dur: 0.4 }, clean: true },
    // 9:16: the summit banner's word lettered in seat space on the balcony
    ...(portrait ? [{ t0: T.it2 - RAMP_LEAD, region: FAR, fn: bandSeatWords(cards.regionMap(FAR).idx, 2, A_V1.finishShort, bannerInkP(A_V1.finishShort), SEATS, 3), flip: { kind: 'ripple' as const, at: [0.5, 0.15] as [number, number], dur: 0.4 }, clean: true }] : []),
    { t0: T.it2, fn: (i) => (inFar(i) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: 0.6 } },
    // S6: NO again
    { t0: T.noGood, region: FAR, picture: noPic, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.3 }, clean: true },
    { t0: T.noGood, fn: (i) => (inFar(i) ? CLEAR : INK.red), flip: { kind: 'round', from: 0.25, dur: 0.4, both: true } },
    // S7: the horse gallops in; the rest lowers
    { t0: T.reins - HORSE_IN - 0.08, region: FAR, picture: horsePic, flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
    { t0: T.reins - HORSE_IN, fn: (i) => (inFar(i) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: 0.6 } },
    // S9: the thesis: the far stand white paper, then a phrase per band on its word (black)
    { t0: T.if4 - 0.05, region: FAR, ink: INK.white, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.2 } },
    word(FAR, thesisFar, thesisFarFn, 0, T.anyone),
    word(FAR, thesisFar, thesisFarFn, 1, T.anywhere),
    word(FAR, thesisFar, thesisFarFn, 2, T.builds),
    // S10: the near stand white, "EVERYONE," then "EVERYWHERE,"
    { t0: T.everyone - 0.45, region: NEAR, ink: INK.white, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.2 } },
    word(NEAR, thesisNear, thesisNearFn, 0, T.everyone),
    word(NEAR, thesisNear, thesisNearFn, 1, T.everywhere),
    // "everywhere": the rest of the bowl lifts its cards too, blank paper (so on DIES every card is already up)
    { t0: T.everywhere + EVERY_UP, fn: (i) => (inFar(i) || inNear(i) ? CLEAR : INK.white), flip: { kind: 'round', from: 0.75, dur: 0.35, both: true } },
    // S11: DIES: every card in the stadium black on the cut's frame (a snap: no turn; DIES_EDGE)
    { t0: T.dies - DIES_EDGE, ink: INK.black, flip: { kind: 'cut', jitter: 0, snap: true }, tight: true, clean: true },
    // and the stand we're on, in the same frame as EVERYONE EVERYWHERE, ends the sentence: red on black
    { t0: T.dies - DIES_EDGE, region: NEAR, picture: diesPic, flip: { kind: 'cut', jitter: 0, snap: true }, tight: true, clean: true },
    // S12: the far stand becomes the map; the rest of the bowl lowers its cards
    { t0: T.it6, region: FARMAP, picture: mapPic, flip: { kind: 'ripple', at: [0.68, 0.32], dur: 0.6 }, clean: true },
    { t0: T.diesEnd + 0.2, fn: (i) => (inFar(i) ? CLEAR : DOWN), flip: { kind: 'scatter', dur: AFTER_DIES_DOWN } },
  ];
  const S = { layers };
  stunts.set(portrait, S);
  return S;
}

/** which shot is on screen at frame time ft */
function shotAt(ft: number) {
  const [b1, , b3] = T.bare;
  if (ft < b1) return 1;
  if (ft < T.lab + Q1_OUT) return 2;
  if (ft < T.it2 - RAMP_LEAD) return 3;
  if (ft < T.versus + Q2_SLIP) return 4;
  if (ft < T.bad + Q2_OUT) return 5;
  if (ft < T.reins - HORSE_IN) return 6;
  if (ft < b3) return 7;
  if (ft < T.if4) return 8;
  if (ft < T.everyone - 0.3) return 9;
  if (ft < T.dies - DIES_EDGE) return 10;
  if (ft < T.it6) return 11;
  if (ft < T.problem - EARTH_CUT) return 12;
  if (ft < T.wall - Q3_BACK) return 13;
  return 14;
}
const BOARD_SHOTS = new Set([2, 5, 8, 13]);

/** a stand shot that holds the whole picture: the camera across from u (16:9 at `cam`, 9:16 in the aisle) */
function standView(portrait: boolean, aspect: number, push: number, cam = CAM.money, u = 0.25, top?: number): View & { aperture: number } {
  const pos = portrait ? aislePos(u) : VIEWS.opposite({ u, from: { v: cam.v, lift: cam.lift } }).pos;
  const span = u > 0.5 ? nearSpan(portrait) : farSpan(portrait);
  return framed(pos, span, aspect, { push, aperture: portrait ? 0.05 : 0, top });
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v1Times(ctx);
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    stunt(ctx.cin.portrait);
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
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const portrait = cin.portrait;
    const aspect = cin.aspect;
    st.attach(ctx.group);
    cards.attach(ctx.group);
    const shot = shotAt(ft);
    const [b1, , b3] = T.bare;
    let v: View & { aperture?: number };
    switch (shot) {
      case 1:
        v = standView(portrait, aspect, easeInOutCubic(seg(t, T.its - 0.12, b1)));
        break;
      case 5:
      case 2:
      case 8:
      case 13: {
        const t0 = shot === 2 ? b1 : shot === 5 ? T.versus + Q2_SLIP : shot === 8 ? b3 : T.problem - EARTH_CUT;
        // three-quarter from the field's north-east with one slow dolly in (BOARDCAM), the north stand under it (the
        // lyric sits there)
        const k = easeInOutCubic(seg(t, t0, t0 + BOARD_PUSH));
        const B = portrait ? BOARDCAM.port : BOARDCAM.land;
        const a = boardArc(board, { x: 0, y: B.y }, B.arc, k);
        v = { pos: a.pos, target: a.target, fov: B.fov, focus: a.dist, near: 0.5 };
        break;
      }
      case 3:
      case 4:
        // NO, then the ramp: one camera, one push from the board cut to the end of the ramp
        v = standView(portrait, aspect, easeInOutCubic(seg(t, T.lab + Q1_OUT, T.versus + Q2_SLIP)), CAM.ramp, 0.25, !BANNER_BOLD.on ? undefined : portrait ? RAMP_TOP_P : RAMP_TOP);
        break;
      case 6:
      case 7:
        // NO again, then the horse: one camera, one push
        v = standView(portrait, aspect, easeInOutCubic(seg(t, T.bad + Q2_OUT, b3)), CAM.horse);
        break;
      case 9:
        v = standView(portrait, aspect, easeInOutCubic(seg(t, T.if4, T.everyone - 0.3)), CAM.money, 0.25, portrait ? undefined : THESIS_TOP);
        break;
      case 10:
        // the reverse: the near stand from the far one, held while EVERYONE, / EVERYWHERE, land
        v = standView(portrait, aspect, easeInOutCubic(seg(t, T.everyone - 0.3, T.dies)), CAM.money, 0.75, portrait ? undefined : THESIS_TOP);
        break;
      case 11: {
        // DIES: no cut. The stand the sentence is on (S10's camera, its push done) snaps black on the crowd's "DIES!", the
        // whole bowl with it, and finishes the sentence in red; the lens creeps in (DIES_PUSH)
        const k = easeInOutCubic(seg(t, T.dies, T.it6));
        const s10 = standView(portrait, aspect, 1, CAM.money, 0.75, portrait ? undefined : THESIS_TOP);
        v = { ...s10, fov: s10.fov * (1 - DIES_PUSH * k) };
        break;
      }
      default:
        v = standView(portrait, aspect, easeInOutCubic(seg(t, shot === 12 ? T.it6 : T.wall - Q3_BACK, shot === 12 ? T.problem - EARTH_CUT : T.end)));
    }
    // (no handheld shake on the NOs or DIES: the cut and the cards carry the hit; the lens holds its push)
    const pos = v.pos.clone();
    const ap = v.aperture ?? 0;
    cin.shot(pos, v.target, { fov: v.fov, aperture: ap, focus: ap ? v.focus : undefined });
    st.pose(cin, t, { near: v.near });
    if (shot === 11) setPool(DIES_POOL);

    cards.update(cin, sub, { base: DOWN, layers: stunt(portrait).layers });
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
