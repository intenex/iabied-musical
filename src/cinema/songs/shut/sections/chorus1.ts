import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { CardSection, CARD_GRADE, DOWN, type Layer, type Wave } from '../../../heroes/sd-cards.ts';
import { Stadium, SEATS, VIEWS, sectionAt, seatIndex, seatFrame } from '../../../heroes/sd-stadium.ts';
import { countTimes, unwatchedAt, project, SITES, type CountTimes } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { chorusRegions, chorusPictures, chorusLayers, chorusBoard, FAR_C, type ChorusRegions, type ChorusPictures } from './b-chorus.ts';
import { ease, lerp, lerp3, withHeadroom, moneyShot } from './b-cam.ts';
import { chantKick } from './b-cam.ts';

/**
 * CHORUS 1 (52.06–72.20, builder B): THE COUNT begins, UNWATCHED 24 → 12. The choreography (what every card does
 * on which word) is b-chorus.ts; the pictures b-pics.ts; the words b-time.ts. Shots, chosen from the frame time
 * (windows from the sung words; the constants below):
 *   S1 chant    52.06 → "(Shut" − 0.08   the money shot: the far stand flips from the Earth to SHUT / IT / DOWN!
 *                                        from its centre out on "Shut", by "down!"; a slow push in
 *   S2 echo     → "Every" − 0.12         high from the north-west pylon: the crowd's echo runs the red round the
 *                                        bowl both ways from the far stand, the whole bowl red by "down!)"
 *   S3 map      → "chip" + MAP_HOLD      the money shot, wider: the far stand wipes into the world map with its
 *                                        24 clusters of AI chips; they flash on "chip"
 *   S3b board   → "see" − 0.3            the scoreboard names it: EVERY AI CHIP THAT COULD BUILD A SMARTER AI,
 *                                        WATCHED 0 · UNWATCHED 24
 *   S4 rings    → RINGS_END              a long lens on the map's east: the clusters slide into their sites on
 *                                        "see" and the watchers' rings close seat by seat, five nations each
 *   S5 hang     → "Every" (nation) − 0.1 the board's UNWATCHED window: the operator lifts 24 off and hangs 12 on the
 *                                        crowd's "down!)"; WATCHED 12
 *   S6 seals    → "sign" − 0.12          aerial: every section of the bowl raises its own nation's seal, round
 *                                        from the far stand
 *   S7 treaty   → "Not" − 0.1            the money shot: the treaty's page; the signature on "sign", the seals
 *                                        stamped on "mean", the tick on "it"
 *   S8 not      → "Shut" (3rd) − 0.1     the three gestures, each from its own angle, turned face down
 *   S9 crane    → "And" − 0.1            three red waves: from the backs of the west stand's fans, a crane up into
 *                                        the floodlight haze over their raised cards, the far stand red
 *   S10 earth   → 72.20                  aerial: the red flips off, the whole bowl becomes the Earth, and on
 *                                        "world" one slow breath runs round it; held through the stomp-claps
 */

// ---------------------------------------------------------------- tweakables
/** the map holds this long past "chip" (its flash) before the cut to the board */
const MAP_HOLD = 0.28;
/** the rings shot starts this long before "see" and ends when the rings have closed (≈ "see" + 1.05) */
const RINGS_LEAD = 0.12;
const RINGS_END = (C: ChorusTimes) => C.see + 1.2;
/** the rings shot frames this point of the map (0..1, y down: Europe, the Gulf, India, East Asia) and its lens */
const RINGS_AT: [number, number] = [0.7, 0.32];
const RINGS_FOV = { land: 13, por: 17 };
/** the far stand sits this much of the frame lower than A's opposite view (sky for the lyrics) */
const HEADROOM = 0.085;
/** 9:16: where the lines sit (fraction of the height): in the sky just above the far stand's rim */
const PORTRAIT_LYRICS = 0.3;
/** the site the rings shot looks at (sd-map SITES: 2 = East Asia, 1 = Europe) */
const RING_SITE = 2;
/** grade (on top of CARD_GRADE) */
const GRADE = { ...CARD_GRADE };
/** the shots that take the chant's camera kick (b-cam › chantKick) */
const KICK_SHOTS = ['chant', 'echo', 'crane'] as const;
/** S9: the crane starts in the west stand (band 1, opposite the far stand) at this row's aisle end (A's rowLevel),
 *  this much over its seated eye height, and rises this far */
const CRANE = { band: 1, row: 16, lift: 0.18, rise: 24 };
const CRANE_SHUTTER = 0.25;
/** S10: over the breathing Earth: the camera's height and how far west of centre (m), the point it looks at (m east),
 *  and its slow turn round the bowl (deg over the shot) */
const EARTH_RISE = { up: 46, back: 30, fov: 58 };

// ---------------------------------------------------------------- state
let cards: CardSection;
let st: Stadium;
let board: Scoreboard;
let R: ChorusRegions;
let P: ChorusPictures;
let C: ChorusTimes;
let T: CountTimes;
let plan: { layers: Layer[]; waves: (t: number) => Wave[] };

type ShotId = 'chant' | 'echo' | 'map' | 'board' | 'rings' | 'hang' | 'seals' | 'treaty' | 'notA' | 'notB' | 'notC' | 'crane' | 'earth';
function shotAt(t: number): { id: ShotId; t0: number; t1: number } {
  const cuts: [ShotId, number][] = [
    ['chant', -1e9],
    ['echo', C.echo1 - 0.08],
    ['map', C.every - 0.12],
    ['board', C.chip + MAP_HOLD],
    ['rings', C.see - RINGS_LEAD],
    ['hang', RINGS_END(C)],
    ['seals', C.nationEvery - 0.1],
    ['treaty', C.sign - 0.12],
    ['notA', C.not - 0.1],
    ['notB', C.not2 - 0.12],
    ['notC', C.not3 - 0.12],
    ['crane', C.shut3[0] - 0.1],
    ['earth', C.and - 0.1],
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (t >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: Math.max(52.06, cuts[k][1]), t1: k + 1 < cuts.length ? cuts[k + 1][1] : 72.2 };
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    C = chorusTimes(ctx.clock, 'chorus1');
    T = countTimes(ctx.clock);
    R = chorusRegions('c1');
    P = chorusPictures(cards, R, T, { only: 1, flash: C.chip, redUntil: C.and });
    // where pre-chorus 1 leaves the stands: the Earth whole on the far stand (C's "you"), the rest down
    const base: Layer[] = [{ t0: -1e9, region: R.map, picture: P.earthFar, tight: true }];
    plan = chorusLayers(R, P, C, base);
    board = new Scoreboard({ id: 'shut/chorus1', env: ctx.cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    chorusBoard(board, C, T, (t) => unwatchedAt(t, T), { from: 52, to: 72.2, chorus: 1 });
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
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.1 - 0.1 * ease(u)), aperture: 0 });
        break;
      }
      case 'echo': {
        const v = VIEWS.pylon(3, { target: { x: 22, y: 4, z: 18 }, portrait: por });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(6, -3, 4)), ease(u)), v.target, { fov: v.fov, aperture: 0 });
        break;
      }
      case 'map': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 29, fovP: 54, from: { v: 0.5, lift: 3 }, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.04 - 0.04 * ease(u)), aperture: 0 });
        break;
      }
      case 'board':
      case 'hang': {
        // the board from the field: its face (the caption names the map) or its score row (UNWATCHED's window being
        // changed), square-on, the north stand's red cards under it (the lyrics sit there, off the plates)
        const face = sh.id === 'board';
        const ty = face ? 6.6 : 4.2;
        const dist = face ? (por ? 98 : 50) : por ? 104 : 38;
        const tg = board.world(0, ty, 0);
        const pos = board.world(-1.2 * (1 - ease(u)), ty - (face ? 6 : 4), dist);
        cin.shot(pos, tg, { fov: face ? 32 : 28, aperture: 0 });
        break;
      }
      case 'rings': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por });
        const tg = cards.picturePoint(R.map, RINGS_AT[0], RINGS_AT[1]);
        const fov = (por ? RINGS_FOV.por : RINGS_FOV.land) * (1.05 - 0.05 * ease(u));
        const w = withHeadroom({ pos: v.pos, target: tg, fov }, 0.12);
        cin.shot(w.pos, w.target, { fov, aperture: 0 });
        break;
      }
      case 'seals': {
        // from the south-west pylon's platform across the bowl: the seals rise section by section round the east
        // stand and the north end (they face the field: an aerial straight down would see only the cards' edges)
        const v = VIEWS.pylon(2, { target: { x: 30, y: 10, z: -40 }, portrait: por, fov: por ? 66 : 50 });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(4, -2, -6)), ease(u)), v.target, { fov: v.fov, aperture: 0 });
        break;
      }
      case 'treaty': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 24, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.03 - 0.03 * ease(u)), aperture: 0 });
        break;
      }
      case 'notA':
      case 'notB':
      case 'notC': {
        const du = sh.id === 'notA' ? 0 : sh.id === 'notB' ? -0.045 : 0.045;
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 25, fovP: 52, from: { u: FAR_C + 0.5 + du, v: sh.id === 'notA' ? 0.36 : 0.2 }, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (1.02 - 0.02 * ease(u)), aperture: 0 });
        break;
      }
      case 'crane': {
        // from the aisle along a west-stand row at seated eye height (the backs of heads, hats, sleeves, the raised
        // cards' stencilled backs), craning up and turning to the far stand over them, into the floodlit haze
        const sec = sectionAt(FAR_C + 0.5, CRANE.band);
        const rv = VIEWS.rowLevel(sec, CRANE.row, { portrait: por });
        const look = cards.regionCentre(R.far);
        const k = ease(u);
        const start = rv.pos.clone().add(new THREE.Vector3(0, CRANE.lift, 0));
        const end = start.clone().add(new THREE.Vector3(0, CRANE.rise, 0)).add(look.clone().sub(rv.pos).setY(0).normalize().multiplyScalar(8));
        const pos = lerp3(start, end, k);
        const tg = lerp3(rv.target, look, ease(Math.min(1, u * 1.15)));
        cin.shot(pos, tg, { fov: lerp(rv.fov, por ? 56 : 40, k), aperture: 0.01 * (1 - k), focus: lerp(rv.focus, 110, k * k) });
        near = 0.03;
        break;
      }
      case 'earth': {
        // from the money shot, up and back over the opposite stand: the map, then the whole bowl round it turned to
        // the Earth's ocean, the breath running round it
        const v0 = moneyShot(VIEWS, { u: FAR_C, portrait: por, fov: 30, fovP: 56 });
        const k = ease(u);
        const pos = v0.pos.clone().add(new THREE.Vector3(-EARTH_RISE.back * k, EARTH_RISE.up * k, 0));
        cin.shot(pos, v0.target.clone().add(new THREE.Vector3(-10 * k, -6 * k, 0)), { fov: lerp(v0.fov, por ? 74 : EARTH_RISE.fov, k), aperture: 0 });
        break;
      }
    }
    // the chant's "down!"s jolt the camera a touch (handheld on the hits)
    if ((KICK_SHOTS as readonly string[]).includes(sh.id)) chantKick(cin.camera, sub.t, [C.down1, C.echoDown1, C.down2, C.echoDown2, ...C.down3]);
    st.pose(cin, sub.t, { near });
    cards.update(cin, sub, { base: DOWN, layers: plan.layers, waves: plan.waves(sub.frameT) });
    board.update(sub.t, { floods: 1, windows: [1, 1] });
  },
  // the crane turns ~90° in under three seconds: a shorter shutter keeps the heads from smearing
  shutter: (_ctx: SectionCtx, t: number) => (shotAt(t).id === 'crane' ? CRANE_SHUTTER : 0.5),
  lyrics(ctx: SectionCtx, t: number) {
    const sh = shotAt(t);
    // 9:16: the far stand is a band across the middle; the lines sit in the sky just over its rim
    if (ctx.cin.portrait && !['board', 'hang', 'seals', 'crane'].includes(sh.id)) return { ...RALLY, place: PORTRAIT_LYRICS };
    // in the dark sky above the rim, or (aerials, the board) low over the field
    if (sh.id === 'seals') return { ...RALLY, place: 'mid' };
    if (sh.id === 'board' || sh.id === 'hang') return { ...RALLY, place: 'low' };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
