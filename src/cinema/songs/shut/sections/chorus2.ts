import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { CardSection, CARD_GRADE, DOWN, type Layer, type Wave } from '../../../heroes/sd-cards.ts';
import { Stadium, VIEWS } from '../../../heroes/sd-stadium.ts';
import { countTimes, unwatchedAt, project, CLUSTERS, HIDDEN, type CountTimes } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { chorusRegions, chorusPictures, chorus2Pictures, chorus2Layers, chorusBoard, FAR_C, NORTH_EYE, type ChorusRegions, type ChorusPictures } from './b-chorus.ts';
import { ease, lerp, lerp3, moneyShot, withHeadroom, aboutAxis } from './b-cam.ts';
import { chantKick } from './b-cam.ts';

/**
 * CHORUS 2 (103.97–124.67, builder B): THE COUNT, UNWATCHED 12 → 3, and the one that hides: an island's
 * UNEXPLAINED POWER DRAW and A SOMBERLY WRITTEN LETTER. The choreography is b-chorus.ts › chorus2Layers (the far
 * stand: the chant, the map, the letter, the map again; the north end under the scoreboard: the power meter, then
 * the three gestures face down); higher and wider than chorus 1 and no frame repeats it. Shots (frame-time windows
 * from the sung words; constants below):
 *   S1 chant    103.97 → "(Shut" − 0.08   from the south-west pylon's platform: the far stand flips SHUT / IT / DOWN!
 *   S2 echo     → "Every" − 0.12          from the north-east pylon, looking south down the bowl: the echo's red
 *                                         runs away round both sides
 *   S3 map      → "chip" + MAP_HOLD       high over the west rim: the map wipes in, its clusters flash on "chip"
 *   S4 board    → "see" − 0.12            the board from low in the north-east corner: UNWATCHED 12, the map named
 *   S5 rings    → "see" + 1.2             the map's west (the lines low, over the track): the Americas', Europe's and
 *                                         Africa's clusters slide into
 *                                         their sites, the rings close
 *   S6 hang     → "Every" (nation) − 0.1  the score row from the right: the operator hangs the 3 a little crooked
 *                                         on the crowd's "down!)"; WATCHED 21
 *   S7 meter    → "mean" − 0.1            from a crane over the pitch, looking north: the board's UNEXPLAINED POWER DRAW over the
 *                                         north end's meter, its needle climbing into the red; seals round the bowl
 *   S8 island   → "Not" − 0.1             the money shot on the map's Indian Ocean: the island pulsing gold
 *   S9 gestures → "press" − GEST_CUT      from the pitch, looking north: the three gestures up and face down
 *   S10 letter  → "Shut" (3rd) − 0.1      the money shot: the sealed letter, its label A SOMBERLY WRITTEN LETTER
 *   S11 ring    → "And" − 0.1             from the far stand's foot across the field, low: the map back, the bowl red,
 *                                         three waves; the island ringed red on the last "down!)"
 *   S12 breathe → 124.67                  high over the west, turning: the red lifts off, the ocean round the map,
 *                                         the breath both ways round the bowl
 */

// ---------------------------------------------------------------- tweakables
const MAP_HOLD = 0.3;
const RINGS_LEAD = 0.12;
const RINGS_END = (C: ChorusTimes) => C.see + 1.2;
/** S5 frames this point of the map (0..1, y down: the Americas and Africa) */
const RINGS_AT: [number, number] = [0.36, 0.5];
const RINGS_FOV = { land: 15, por: 19 };
/** S9 → S10: the cut to the letter comes this long before "press" */
const GEST_CUT = 0.35;
/** the meter's needle climbs from "nation" to "sign" (s after each) */
const METER = { from: 0.15, to: 0.35 };
/** the crooked 3 (rad, + = clockwise) */
const CROOKED = 0.13;
const GRADE = { ...CARD_GRADE };
/** the shots that take the chant's camera kick (b-cam › chantKick) */
const KICK_SHOTS = ['chant', 'echo', 'ring'] as const;
const HEADROOM = 0.085;
const PORTRAIT_LYRICS = 0.3;
/** S7/S9: on the pitch's north half, looking up at the north end and the scoreboard over it */
const NORTH_SHOT = { pos: NORTH_EYE.clone(), target: new THREE.Vector3(0, 15, -125), fov: 51, fovP: 78, backP: new THREE.Vector3(0, 7, 42) };
/** where the lines sit in the north shots (fraction of the height): over the track, under the north end's picture */
const NORTH_LYRICS = 0.935;
/** S12: high over the west half (m), looking at the far stand, turning (deg) */
const BREATHE_AIR = { height: 128, back: 72, look: 52, yaw0: -32, yaw1: 14 };

// ---------------------------------------------------------------- state
let cards: CardSection;
let st: Stadium;
let board: Scoreboard;
let R: ChorusRegions;
let P: ChorusPictures;
let C: ChorusTimes;
let T: CountTimes;
let plan: { layers: Layer[]; waves: (t: number) => Wave[] };

type ShotId = 'chant' | 'echo' | 'map' | 'board' | 'rings' | 'hang' | 'meter' | 'island' | 'gestures' | 'letter' | 'ring' | 'breathe';
function shotAt(t: number): { id: ShotId; t0: number; t1: number } {
  const cuts: [ShotId, number][] = [
    ['chant', -1e9],
    ['echo', C.echo1 - 0.08],
    ['map', C.every - 0.12],
    ['board', C.chip + MAP_HOLD],
    ['rings', C.see - RINGS_LEAD],
    ['hang', RINGS_END(C)],
    ['meter', C.nationEvery - 0.1],
    ['island', C.mean - 0.1],
    ['gestures', C.not - 0.1],
    ['letter', C.press - GEST_CUT],
    ['ring', C.shut3[0] - 0.1],
    ['breathe', C.and - 0.1],
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (t >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: Math.max(103.97, cuts[k][1]), t1: k + 1 < cuts.length ? cuts[k + 1][1] : 124.67 };
}

/** the hidden island's place on the far stand (world) */
function islandPoint() {
  const m = cards.regionMap(R.map);
  const c = CLUSTERS[HIDDEN];
  const [x, y] = project(c.lon, c.lat, { x: 0, y: 0, w: m.w, h: m.h });
  return cards.picturePoint(R.map, x / m.w, y / m.h);
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    C = chorusTimes(ctx.clock, 'chorus2');
    T = countTimes(ctx.clock);
    R = chorusRegions('c2');
    P = chorusPictures(cards, R, T, { only: 2, flash: C.chip, redUntil: C.and });
    const P2 = chorus2Pictures(cards, R, [C.nation + METER.from, C.sign + METER.to]);
    // where pre-chorus 2 leaves the stands: the Earth whole on the far stand (every gap filled), the rest down
    const base: Layer[] = [{ t0: -1e9, region: R.map, picture: P.earthFar, tight: true }];
    plan = chorus2Layers(R, P, P2, C, base);
    board = new Scoreboard({ id: 'shut/chorus2', env: ctx.cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    chorusBoard(board, C, T, (t) => unwatchedAt(t, T), { from: 103.9, to: 124.7, chorus: 2, crooked: CROOKED });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    st.attach(ctx.group);
    cards.attach(ctx.group);
    const sh = shotAt(sub.frameT);
    const u = (sub.t - sh.t0) / Math.max(0.1, sh.t1 - sh.t0);
    const por = cin.portrait;
    Object.assign(cin.grade, GRADE);
    let near = 0.2;
    switch (sh.id) {
      case 'chant': {
        // from the south-west pylon's platform, high across the field at the far stand
        const v = VIEWS.pylon(2, { target: cards.regionCentre(R.far), portrait: por, fov: por ? 50 : 27 });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(3, -2, -4)), ease(u)), v.target, { fov: v.fov * (1.06 - 0.06 * ease(u)), aperture: 0 });
        break;
      }
      case 'echo': {
        // from the north-east pylon, looking down the bowl to the south: the echo's red runs away round both sides
        const v = VIEWS.pylon(0, { target: { x: -10, y: 8, z: 40 }, portrait: por, fov: por ? 70 : 52 });
        cin.shot(v.pos, lerp3(v.target, v.target.clone().add(new THREE.Vector3(-8, 0, 10)), ease(u)), { fov: v.fov, aperture: 0 });
        break;
      }
      case 'map': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 31, fovP: 56, from: { v: 0.98, lift: 14 }, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.05 - 0.05 * ease(u)), aperture: 0 });
        break;
      }
      case 'board':
      case 'hang': {
        // the board from below and to one side (chorus 1 had it square-on): the map's name, then the crooked 3
        const face = sh.id === 'board';
        const tg = board.world(face ? 0 : por ? 2.5 : 6.5, face ? 6.2 : 4.4, 0);
        const pos = face ? board.world(-13 + 2 * ease(u), -11, por ? 118 : 40) : board.world(17 - 1.5 * ease(u), -2, por ? 112 : 30);
        cin.shot(pos, tg, { fov: face ? 34 : 30, aperture: 0 });
        break;
      }
      case 'rings': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por });
        const tg = cards.picturePoint(R.map, RINGS_AT[0], RINGS_AT[1]);
        const fov = (por ? RINGS_FOV.por : RINGS_FOV.land) * (1.05 - 0.05 * ease(u));
        const w = withHeadroom({ pos: v.pos, target: tg, fov }, -0.16);
        cin.shot(w.pos, w.target, { fov, aperture: 0 });
        break;
      }
      case 'meter':
      case 'gestures': {
        // from the pitch's north half, looking up at the north end: the scoreboard's caption over the north end's
        // picture (picture and name in one frame)
        // (9:16 stands further back along the same line, wider, so the north end's picture fits across)
        const pos = NORTH_SHOT.pos.clone().add(new THREE.Vector3(sh.id === 'meter' ? -4 + 3 * ease(u) : 3 - 2 * ease(u), 0, 0)).add(por ? NORTH_SHOT.backP : new THREE.Vector3());
        cin.shot(pos, NORTH_SHOT.target, { fov: por ? NORTH_SHOT.fovP : NORTH_SHOT.fov, aperture: 0 });
        break;
      }
      case 'island': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por });
        const fov = (por ? 24 : 16) * (1.06 - 0.06 * ease(u));
        // the stand's foot and the track at the bottom of the frame (the lines sit there, off the picture)
        const w = withHeadroom({ pos: v.pos, target: islandPoint(), fov }, -0.16);
        cin.shot(w.pos, w.target, { fov, aperture: 0 });
        break;
      }
      case 'letter': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 26, from: { u: FAR_C + 0.5 - 0.03, v: 0.62 }, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.04 - 0.04 * ease(u)), aperture: 0 });
        break;
      }
      case 'ring': {
        // low from the opposite stand's front rows, across the field: the map back, the bowl red round it; the
        // island's red ring closes on the last "down!)"
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 30, fovP: 58, from: { v: 0.04, lift: 1.6 }, headroom: 0.05 });
        const tg = lerp3(v.target, islandPoint(), 0.35 * ease(u));
        cin.shot(v.pos, tg, { fov: v.fov * (1.0 - 0.22 * ease(u)), aperture: 0 });
        break;
      }
      case 'breathe': {
        const yaw = lerp(BREATHE_AIR.yaw0, BREATHE_AIR.yaw1, ease(u));
        const pos = aboutAxis(new THREE.Vector3(-BREATHE_AIR.back, BREATHE_AIR.height, 0), yaw);
        const tg = aboutAxis(new THREE.Vector3(BREATHE_AIR.look, 14, 0), yaw);
        cin.shot(pos, tg, { fov: por ? 72 : 52, aperture: 0 });
        break;
      }
    }
    // the chant's "down!"s jolt the camera a touch (handheld on the hits)
    if ((KICK_SHOTS as readonly string[]).includes(sh.id)) chantKick(cin.camera, sub.t, [C.down1, C.echoDown1, C.down2, C.echoDown2, ...C.down3]);
    st.pose(cin, sub.t, { near });
    cards.update(cin, sub, { base: DOWN, layers: plan.layers, waves: plan.waves(sub.frameT) });
    board.update(sub.t, { floods: 1, windows: [1, 1] });
  },
  lyrics(ctx: SectionCtx, t: number) {
    const sh = shotAt(t);
    // low over the field and track: the board (its plates and captions) and the north end's pictures fill the top
    if (sh.id === 'meter' || sh.id === 'gestures') return { ...RALLY, place: ctx.cin.portrait ? 'low' : NORTH_LYRICS };
    if (['board', 'hang', 'breathe', 'island', 'rings'].includes(sh.id)) return { ...RALLY, place: 'low' };
    if (ctx.cin.portrait && !['meter', 'gestures', 'echo', 'chant'].includes(sh.id)) return { ...RALLY, place: PORTRAIT_LYRICS };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
