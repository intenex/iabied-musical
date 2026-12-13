import * as THREE from 'three';
import { CardSection, INK, CLEAR, DOWN, cardsEye, type Layer, type Region, type Wave, type Picture } from '../../../heroes/sd-cards.ts';
import { mapLayer, paintWorld, type CountTimes, type WorldOpts } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { SEATS, VIEWS } from '../../../heroes/sd-stadium.ts';
import type { ChorusTimes } from './b-time.ts';
import { chantPic, treatyPic, signaturePic, sealsPic, tickPic, sealOfSeat, oceanOfSeat, pausePic, promisePic, releasePic, letterPic, meterPic, meterLabel, laidOut, layoutOf, seatInks, type ChantOpts } from './b-pics.ts';
import { eye, framed } from './a-cams.ts';
import { earthPic } from './c-pics.ts';
import { FAR_SPAN_P, moneyShot } from './b-cam.ts';
import { B_CHORUS } from '../copy.ts';

/**
 * THE CHORUS's CHOREOGRAPHY (builder B; chorus1 and chorus2 share it): what every card in the bowl does, keyed to
 * the sung words (b-time.ts), as card-section layers; and what the scoreboard's operator hangs. The pictures are
 * b-pics.ts; the map is heroes/sd-map.ts. The far stand (the EAST stand, u 0.16–0.34, read straight from the
 * money shot's platform in the west stand) carries every picture; the rest of the bowl answers the chant.
 *
 * Per chorus (chorus 2 adds the hidden island, the meter and the letter; see `extras`):
 *   "Shut"            the far stand flips to SHUT / IT / DOWN! from its centre out, landing by "down!"
 *   "(Shut"           the crowd's echo: the rest of the bowl flips red round from the far stand both ways, by "down!)"
 *   "Every AI chip"   THE COUNT: the far stand flips to the world map (a wipe), the clusters flash on "chip",
 *                     slide into their sites on "see" and the watchers' rings close
 *   "Shut … (Shut"    the echo runs round the red bowl as a wave (fans up, cards lifted)
 *   "Every nation"    every section of the bowl raises its own nation's seal, round from the far stand; the far stand
 *                     becomes the treaty's page; "sign" the signature, "mean" the seals stamped, "it" the tick
 *   "Not a pause …"   the three gestures flipped up by their words, each turned face down (blank backs) on the stomp
 *   the third chant   the bowl red again, SHUT / IT / DOWN! on the far stand, and two more echoes as waves both ways
 *   "And let …"       the red flips off: the whole bowl becomes the Earth (u = longitude), and on "world" one slow
 *                     breath (a wave with a pale band) runs round it
 */

// ---------------------------------------------------------------- tweakables
/**
 * the far stand (A's east straight) and the money shot's centre: centred a little south of the stand's middle so the
 * words of bands 0 and 2 sit between that band's two tunnel mouths (A's TUNNELS at u 0.2207 and 0.338; a vomitory is
 * a hole in the picture), with the picture's content in b-pics CONTENT_WIDE
 */
export const FAR_U: [number, number] = [0.19, 0.368];
export const FAR_C = 0.279;
/** a picture flips in this long before its word, so it reads ON the word */
export const LEAD = 0.28;
/** the chant's ripple from the far stand's centre (s) and the echo's run round the bowl (s, half a lap) */
export const CHANT_RIPPLE = 0.55;
export const ECHO_ROUND = 0.62;
/** the seals' run round the bowl on "Every nation" (s) */
export const SEALS_ROUND = 0.9;
/** the echo waves: laps per second (half a lap each way from the far stand), how long a fan is up (s) */
export const ECHO_WAVE = { speed: 0.8, width: 0.22, amp: 0.85, band: 0.035 };
/** chorus 1's second echo (57.2): how far past each end of the far stand its wave starts (u, a share of the way round
 *  the bowl; a section is about 0.03). From the far stand's ends it crossed the two blocks at the right edge of the
 *  rings shot's long lens in its last six frames: red, white, dark, pink, then the cut: a strobe (round 4). Those
 *  blocks now hold their red to the cut; the rest of the bowl gets the wave at the same times as before. 0 = before */
export const ECHO2_CLEAR = 0.09;
/** the breath: one slow lap from "world" (laps/s), its pale band (u) and how long a fan is up (s) */
export const BREATH = { speed: 0.26, width: 0.55, amp: 1, band: 0.09 };
/** the red flips off for the Earth on "And", round the bowl (s) */
export const EARTH_ROUND = 1.0;
/** the Earth round the bowl: the longitude at u = 0 (the north end); the far stand (u 0.25) is then lon 0 */
export const EARTH_LON0 = -90;

export interface ChorusRegions {
  far: Region;
  map: Region;
  others: Region;
  all: Region;
  bowl: Region;
  /** the north end under the scoreboard, read from the pitch (chorus 2: the meter and the three gestures) */
  north: Region;
}
/** where the north end's pictures read straight from: chorus 2's crane camera over the pitch's north half (chorus2.ts › NORTH_SHOT) */
export const NORTH_EYE = new THREE.Vector3(0, 19, -28);
/** the north end's span (u, wrapping through 0) per aspect: 9:16 a slice about as wide as the stand is tall */
export const NORTH_U: [number, number] = [0.915, 0.085];
const inNorth = (seat: number) => SEATS.u[seat] >= NORTH_U[0] || SEATS.u[seat] <= NORTH_U[1];
/**
 * The far stand per aspect (A's a-cams: 16:9 the middle of the east straight, read from the opposite stand's camera
 * platform; 9:16 a slice about as wide as the stand is tall, read from the opposite balcony's aisle camera, so the
 * stunt fills the tall frame) and the map's window (9:16 shows Europe, Africa and Asia, as A's v1 map)
 */
export const MAP_WIN: { l: WorldOpts; p: WorldOpts } = { l: {}, p: { lon0: -15, lon1: 125, lat0: 70, lat1: -38 } };
export function chorusRegions(tag: string, portrait = false): ChorusRegions {
  const t = `${tag}-${portrait ? 'p' : 'l'}`;
  if (portrait) {
    // 9:16: each picture is laid out in the frame of the shot that reads it (the balcony aisle's money shot; the
    // north crane's slice), so every band spans the frame's width
    const v = moneyShot(VIEWS_LIKE, { u: FAR_C, portrait: true, aspect: 9 / 16, push: 1 });
    const view = { pos: v.pos, target: v.target, fov: v.fov, aspect: 9 / 16 };
    const nv = framed(NORTH_EYE, NORTH_SPAN_P, 9 / 16, { push: 1 });
    const far: Region = { u0: FAR_STAND[0], u1: FAR_STAND[1], view, name: `${t}-far` };
    return {
      far,
      map: { u0: FAR_STAND[0], u1: FAR_STAND[1], view, gaps: false, name: `${t}-map` },
      // the rest of the bowl, cut round FAR_SPAN_P; the money shot's view sees past that slice, so its seats are left
      // out (notIn), or the red echo after a chant overwrote the chant's outer letters (SHU / I / DOWN!, 64.8-67.0)
      others: { u0: FAR_SPAN_P[1], u1: FAR_SPAN_P[0], notIn: far, name: `${t}-others` },
      all: { name: `${tag}-all` },
      bowl: { gaps: false, name: `${tag}-bowl` },
      north: { u0: NORTH_U[0], u1: NORTH_U[1], view: { pos: nv.pos, target: nv.target, fov: nv.fov, aspect: 9 / 16 }, name: `${t}-north` },
    };
  }
  const at = eye(false, FAR_C);
  return {
    far: { u0: FAR_U[0], u1: FAR_U[1], from: at, name: `${t}-far` },
    map: { u0: FAR_U[0], u1: FAR_U[1], from: at, gaps: false, name: `${t}-map` },
    others: { u0: FAR_U[1], u1: FAR_U[0], name: `${t}-others` },
    all: { name: `${tag}-all` },
    bowl: { gaps: false, name: `${tag}-bowl` },
    north: { u0: NORTH_U[0], u1: NORTH_U[1], from: NORTH_EYE, name: `${t}-north` },
  };
}
/** the whole east straight (a 9:16 view region keeps what its camera sees of it) */
const FAR_STAND: [number, number] = [0.16, 0.36];
/** the north end's 9:16 slice (u, through 0): about as wide as the stand is tall */
export const NORTH_SPAN_P: [number, number] = [-0.03, 0.03];
const VIEWS_LIKE = VIEWS;

export interface ChorusPictures {
  chant: Picture;
  treaty: Picture;
  signature: Picture;
  seals: Picture;
  tick: Picture;
  pause: Picture;
  promise: Picture;
  release: Picture;
  earth: Picture;
  /** the bare world on the far stand (where the pre-chorus leaves it: C's Earth, whole) */
  earthFar: Picture;
  stock: Picture;
  letter: Picture;
  map: (t: number) => Picture;
  meter: (t: number) => Picture;
}

/**
 * 9:16 letters the pictures' words in SEAT space (b-pics › standWords, seatInks; sweep 2026-10-31 #48): the far
 * stand's and the north end's pictures are painted without them and keep every seat's ink here, and their layers take
 * it as `fn` (seatFace). false = the words drawn into the 9:16 pictures in the typeface, as before
 */
const SEAT_WORDS_P = true;
const SEAT_INKS = new WeakMap<Picture, Uint8Array>();
function seated(cards: CardSection, R: Region, p: Picture) {
  const inks = seatInks(cards, R, p);
  if (inks) SEAT_INKS.set(p, inks);
  return p;
}
/** a picture as a layer's face: its seat inks when it has them (9:16's lettered words), else the picture itself */
export function seatFace(p: Picture): Pick<Layer, 'picture' | 'fn'> {
  const inks = SEAT_INKS.get(p);
  return inks ? { fn: (i: number) => inks[i] } : { picture: p };
}

export interface Chorus2Pictures {
  north: { pause: Picture; promise: Picture; release: Picture; stock: Picture; meter: (t: number) => Picture; meterWords: Picture | null };
}
/** chorus 2's extra pictures on the north end (under the scoreboard): the power meter and the three gestures */
export function chorus2Pictures(cards: CardSection, R: ChorusRegions, meter: [number, number], portrait = false): Chorus2Pictures {
  const L = layoutOf(cards.regionMap(R.north), portrait, portrait && SEAT_WORDS_P);
  const blank = () => laidOut(cards.picture(R.north), L);
  const n = (fn: (p: Picture) => Picture) => seated(cards, R.north, fn(blank()));
  // the gauge's label under it (sweep 9): 16:9 lettered into the meter's base, 9:16 a seat-lettered layer over it
  const base = portrait ? blank() : meterLabel(blank().fill(INK.white));
  const meterWords = portrait ? seated(cards, R.north, meterLabel(blank().fill(CLEAR))) : null;
  const [m0, m1] = meter;
  return {
    north: {
      pause: n(pausePic),
      promise: n(promisePic),
      release: n(releasePic),
      stock: n((p) => p.fill(INK.stock)),
      // the needle climbs into the red over [m0, m1], one flip frame per tenth of a second, then trembles there
      meter: (t: number) => {
        const k = Math.floor(Math.max(0, t - m0) * 10) / 10 / Math.max(0.1, m1 - m0);
        const shake = t > m1 ? 0.03 * Math.sin(Math.floor(t * 8) * 2.1) : 0;
        return meterPic(laidOut(base.clone(), L), Math.min(0.97, k * 0.95 + shake), !portrait);
      },
      meterWords,
    },
  };
}

/** the globes pre-chorus 1 and 2 leave up (c-pics earthPic options: pre1 / pre2 › EARTH) */
const PRE_EARTH = { c1: { lon0: 28, lat0: 16, r: 0.46 }, c2: { lon0: -78, lat0: 12, r: 0.46 } };
export function chorusPictures(cards: CardSection, R: ChorusRegions, T: CountTimes, o: { only: 1 | 2; flash: number; redUntil: number; meter?: [number, number]; chantSeats?: { bands: number[]; style?: ChantOpts['seatStyle'] }; chantLetters?: number[] }, portrait = false): ChorusPictures {
  const L = layoutOf(cards.regionMap(R.far), portrait, portrait && SEAT_WORDS_P);
  const blank = () => laidOut(cards.picture(R.far), L);
  const far = (fn: (p: Picture) => Picture) => seated(cards, R.far, fn(blank()));
  const meterBase = blank();
  const [m0, m1] = o.meter ?? [0, 0];
  const win = portrait ? MAP_WIN.p : MAP_WIN.l;
  return {
    // (9:16 with `chantSeats`: those tiers' words in the typeface on the seats, b-pics › chantPic `seat`; chorus 2's IT)
    // (16:9 with `chantLetters`: those tiers' words letter by letter on the measured cells, b-pics › chantPic `letters`; chorus 2's IT)
    chant: far(portrait && o.chantSeats ? (p) => chantPic(p, { seat: true, bands: o.chantSeats!.bands, seatStyle: o.chantSeats!.style }) : !portrait && o.chantLetters ? (p) => chantPic(p, { letters: L, bands: o.chantLetters }) : chantPic),
    treaty: far(treatyPic),
    signature: far(signaturePic),
    seals: far((p) => sealsPic(p, 0)),
    tick: far(tickPic),
    pause: far(pausePic),
    promise: far(promisePic),
    release: far(releasePic),
    letter: far((p) => letterPic(p)),
    stock: far((p) => p.fill(INK.stock)),
    earth: paintWorld(cards.picture(R.bowl), undefined, { lon0: EARTH_LON0, lon1: EARTH_LON0 + 360 }),
    // the Earth the pre-chorus leaves on the far stand (sweep 8: the chorus opened on the flat map instead, a pop at the cut)
    earthFar: earthPic(cards, R.map, o.only === 1 ? PRE_EARTH.c1 : PRE_EARTH.c2),
    map: mapLayer(cards.picture(R.map), T, { only: o.only, flash: o.flash, redUntil: o.redUntil, world: win }),
    // the meter's needle climbs into the red over [m0, m1], one flip frame per tenth of a second
    meter: (t: number) => meterPic(laidOut(meterBase.clone(), L), Math.min(1, Math.max(0, (Math.floor((t - m0) * 10) / 10 / Math.max(0.1, m1 - m0)) * 0.95))),
  };
}

/** the whole chorus as card layers (in time order) and its waves */
export function chorusLayers(R: ChorusRegions, P: ChorusPictures, C: ChorusTimes, base: Layer[] = []): { layers: Layer[]; waves: (t: number) => Wave[] } {
  const ripple = (dur: number) => ({ kind: 'ripple' as const, at: [0.5, 0.5] as [number, number], dur });
  const redOthers = (t0: number): Layer => ({ t0, region: R.others, ink: INK.red, flip: { kind: 'round', from: FAR_C, dur: ECHO_ROUND, both: true } });
  const faceDown = (t0: number): Layer => ({ t0, region: R.far, picture: P.stock, flip: { kind: 'wipe', dir: 'down', dur: 0.2 }, clean: true });
  const layers: Layer[] = [
    ...base,
    // the first chant and its echo
    { t0: C.shut1, region: R.far, picture: P.chant, flip: ripple(CHANT_RIPPLE), clean: true },
    redOthers(C.echo1),
    // THE COUNT
    { t0: C.every - 0.05, region: R.map, picture: P.map, flip: { kind: 'wipe', dir: 'right', dur: 0.5 } },
    // the treaty: every section's seal round the bowl; the far stand is the page
    { t0: C.nationEvery - 0.08, region: R.others, fn: (s) => { const k = sealOfSeat(s); return k === CLEAR ? INK.white : k; }, flip: { kind: 'round', from: FAR_C, dur: SEALS_ROUND, both: true } },
    { t0: C.nationEvery - 0.08, region: R.far, ...seatFace(P.treaty), flip: { kind: 'wipe', dir: 'down', dur: 0.35 }, clean: true },
    { t0: C.sign - 0.06, region: R.far, picture: P.signature, flip: { kind: 'wipe', dir: 'right', dur: 0.45 }, clean: true },
    { t0: C.mean - 0.04, region: R.far, picture: P.seals, flip: { kind: 'cut', jitter: 0.03 }, clean: true, tight: true },
    { t0: C.meanIt - 0.05, region: R.far, picture: P.tick, flip: { kind: 'wipe', dir: 'right', dur: 0.18 }, clean: true },
    // not a pause, not a promise, not a press release: each up by its word, face down on the next stomp
    { t0: C.pause - LEAD, region: R.far, ...seatFace(P.pause), flip: ripple(0.24), clean: true },
    faceDown(C.not2 - 0.1),
    { t0: C.promise - LEAD, region: R.far, ...seatFace(P.promise), flip: ripple(0.24), clean: true },
    faceDown(C.not3 - 0.1),
    { t0: C.press - LEAD, region: R.far, ...seatFace(P.release), flip: ripple(0.24), clean: true },
    faceDown((C.release + C.shut3[0]) / 2),
    // the third chant
    { t0: C.shut3[0], region: R.far, picture: P.chant, flip: ripple(CHANT_RIPPLE), clean: true },
    redOthers(C.shut3[0] + 0.1),
    // the whole world breathes: the red flips off round the bowl (the rest of the bowl the Earth's ocean and cloud), and
    // the far stand is the map again, its unwatched clusters' red halos gone
    { t0: C.and - 0.05, region: R.others, fn: oceanOfSeat, flip: { kind: 'round', from: FAR_C, dur: EARTH_ROUND, both: true } },
    { t0: C.and - 0.05, region: R.map, picture: P.map, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.5 } },
  ];
  // the echoes leave the far stand from its two ends and run round the bowl to meet opposite it (the far stand keeps
  // its picture)
  const echo = (t0: number, dir: 1 | -1): Wave => ({ t0, speed: ECHO_WAVE.speed, startU: dir > 0 ? FAR_U[1] : FAR_U[0], laps: 1, amp: ECHO_WAVE.amp, width: ECHO_WAVE.width, dir, span: 0.5 - (FAR_U[1] - FAR_U[0]) / 2, ink: INK.white, band: ECHO_WAVE.band });
  // chorus 1's second echo starts ECHO2_CLEAR past each end of the far stand, at the time it would have got there
  const echoClear = (t0: number, dir: 1 | -1): Wave => {
    const e = echo(t0, dir);
    return { ...e, t0: t0 + ECHO2_CLEAR / e.speed, startU: (((e.startU + dir * ECHO2_CLEAR) % 1) + 1) % 1, span: e.span - ECHO2_CLEAR };
  };
  const waves = (t: number): Wave[] => {
    if (t >= C.world - 0.5) return [{ t0: C.world, speed: BREATH.speed, startU: FAR_C, laps: 1, amp: BREATH.amp, width: BREATH.width, dir: 1, span: 1, ink: INK.white, band: BREATH.band }];
    if (t >= C.shut3[2] - 0.2) return [echo(C.shut3[1], 1), echo(C.shut3[1], -1), echo(C.shut3[2], 1), echo(C.shut3[2], -1)];
    if (t >= C.shut3[1] - 0.2) return [echo(C.shut3[1], 1), echo(C.shut3[1], -1)];
    if (t >= C.echo2 - 0.2 && t < C.nationEvery) return [echoClear(C.echo2, 1), echoClear(C.echo2, -1)];
    return [];
  };
  return { layers, waves };
}

/**
 * CHORUS 2's layers: as chorus 1, except that the far stand keeps the map through "Every nation" (the hidden island
 * pulsing from the second chant's "down!)") while the north end under the scoreboard draws the power meter, its
 * needle climbing into the red; on "Not a pause …" the far stand draws the sealed letter (its wax seal of several
 * nations) while the north end flips the three gestures up and face down on their words; the third chant brings the
 * map back and the island is ringed red (T.circle); "breathe" as chorus 1, the breath bigger.
 */
export function chorus2Layers(R: ChorusRegions, P: ChorusPictures, P2: Chorus2Pictures, C: ChorusTimes, base: Layer[] = []): { layers: Layer[]; waves: (t: number) => Wave[] } {
  const ripple = (dur: number) => ({ kind: 'ripple' as const, at: [0.5, 0.5] as [number, number], dur });
  const redOthers = (t0: number): Layer => ({ t0, region: R.others, ink: INK.red, flip: { kind: 'round', from: FAR_C, dur: ECHO_ROUND, both: true } });
  const N = P2.north;
  const northDown = (t0: number): Layer => ({ t0, region: R.north, picture: N.stock, flip: { kind: 'wipe', dir: 'down', dur: 0.2 }, clean: true });
  const layers: Layer[] = [
    ...base,
    // (seatFace: a picture with no seat-lettered words is its own face, so only 9:16's chant with `chantSeats` changes)
    { t0: C.shut1, region: R.far, ...seatFace(P.chant), flip: ripple(CHANT_RIPPLE), clean: true },
    redOthers(C.echo1),
    { t0: C.every - 0.05, region: R.map, picture: P.map, flip: { kind: 'wipe', dir: 'left', dur: 0.5 } },
    // every section's seal round the bowl, except the north end (it draws the meter under the board)
    { t0: C.nationEvery - 0.08, region: R.others, fn: (s) => { if (inNorth(s)) return CLEAR; const k = sealOfSeat(s); return k === CLEAR ? INK.white : k; }, flip: { kind: 'round', from: FAR_C, dur: SEALS_ROUND, both: true } },
    { t0: C.nationEvery - 0.2, region: R.north, picture: N.meter, flip: { kind: 'wipe', dir: 'up', dur: 0.3 }, clean: true },
    ...(N.meterWords ? [{ t0: C.nationEvery - 0.2, region: R.north, ...seatFace(N.meterWords), flip: { kind: 'wipe' as const, dir: 'up' as const, dur: 0.3 } }] : []),
    // not a pause, not a promise, not a press release: the north end flips each up and face down; the far stand writes
    // the letter
    { t0: C.not - 0.05, region: R.far, ...seatFace(P.letter), flip: { kind: 'wipe', dir: 'down', dur: 0.4 }, clean: true },
    { t0: C.pause - LEAD, region: R.north, ...seatFace(N.pause), flip: ripple(0.24), clean: true },
    northDown(C.not2 - 0.1),
    { t0: C.promise - LEAD, region: R.north, ...seatFace(N.promise), flip: ripple(0.24), clean: true },
    northDown(C.not3 - 0.1),
    { t0: C.press - LEAD, region: R.north, ...seatFace(N.release), flip: ripple(0.24), clean: true },
    northDown((C.release + C.shut3[0]) / 2),
    // the third chant: the map back on the far stand (the island ringed red on the last "down!)"), the bowl red
    { t0: C.shut3[0], region: R.map, picture: P.map, flip: ripple(CHANT_RIPPLE) },
    redOthers(C.shut3[0] + 0.1),
    { t0: C.and - 0.05, region: R.others, fn: oceanOfSeat, flip: { kind: 'round', from: FAR_C, dur: EARTH_ROUND, both: true } },
    { t0: C.and - 0.05, region: R.map, picture: P.map, flip: { kind: 'ripple', at: [0.5, 0.5], dur: 0.5 } },
  ];
  const echo = (t0: number, dir: 1 | -1): Wave => ({ t0, speed: ECHO_WAVE.speed, startU: dir > 0 ? FAR_U[1] : FAR_U[0], laps: 1, amp: ECHO_WAVE.amp, width: ECHO_WAVE.width, dir, span: 0.5 - (FAR_U[1] - FAR_U[0]) / 2, ink: INK.white, band: ECHO_WAVE.band });
  const waves = (t: number): Wave[] => {
    // the breath, bigger: both ways round from the far stand, slower, a wider pale band
    if (t >= C.world - 0.5)
      return [1, -1].map((dir) => ({ t0: C.world, speed: BREATH2.speed, startU: FAR_C, laps: 1, amp: BREATH.amp, width: BREATH2.width, dir, span: 0.5, ink: INK.white, band: BREATH2.band }));
    if (t >= C.shut3[2] - 0.2) return [echo(C.shut3[1], 1), echo(C.shut3[1], -1), echo(C.shut3[2], 1), echo(C.shut3[2], -1)];
    if (t >= C.shut3[1] - 0.2) return [echo(C.shut3[1], 1), echo(C.shut3[1], -1)];
    if (t >= C.echo2 - 0.2 && t < C.nationEvery) return [echo(C.echo2, 1), echo(C.echo2, -1)];
    return [];
  };
  return { layers, waves };
}
/** chorus 2's breath: half a lap each way from the far stand, meeting opposite it (laps/s), wider */
export const BREATH2 = { speed: 0.11, width: 0.8, band: 0.1 };

/** the scoreboard's program for a chorus (C's board: words from copy.ts › B_CHORUS) */
/** the board's caption row (who counts) lands this long after "Every", after the top row's map name (s) */
const BOARD_RINGS_LAG = 0.8;
export function chorusBoard(board: Scoreboard, C: ChorusTimes, T: CountTimes, unwatched: (t: number) => number, o: { from: number; to: number; chorus: 1 | 2; crooked?: number }) {
  const W = B_CHORUS.board1;
  // sweep 7: the head and both long rows stood empty until "nation", three blank slots over the score that read as an
  // unfinished panel in the square-on board shot; now the board names THE COUNT and its goal from the first frame, the
  // map's name lands big in the top row on "Every AI chip" and who counts in the caption row
  board.set('head', W.head, { tone: 'yellow' });
  board.set('line2', W.goal);
  board.set('nameL', W.watched);
  board.set('nameR', W.unwatched);
  board.set('numR', String(unwatched(o.from)));
  board.set('numL', String(24 - unwatched(o.from)));
  board.drop('line1', W.map, C.every + 0.5);
  board.drop('cap', W.rings, C.every + BOARD_RINGS_LAG);
  // the next plates on the crowd's "down!)" (THE COUNT): UNWATCHED down a step, WATCHED up (in chorus 2 the operator
  // hangs the 3 a little crooked)
  const step = T.hang[o.chorus - 1];
  board.hang('numR', String(unwatched(step + 0.01)), step, { crooked: o.crooked });
  board.hang('numL', String(24 - unwatched(step + 0.01)), step + 0.45);
  board.slide('line1', W.treaty, C.nation);
  board.slide('line2', W.treatyLine, C.sign);
  if (o.chorus === 1) {
    board.drop('cap', W.meant, C.meanIt + 0.1);
    board.drop('cap', W.instead, C.promise);
  } else {
    board.drop('cap', B_CHORUS.board2.power, C.nation + 0.2);
    board.drop('cap', W.instead, C.not + 0.25);
    board.drop('cap', B_CHORUS.board2.letter, C.press);
  }
}

/** a point a little way in front of the far stand's picture centre (for cameras) */
export function farTarget(cards: CardSection, R: ChorusRegions, out = new THREE.Vector3()) {
  return cards.regionCentre(R.map, out);
}
export { DOWN };
