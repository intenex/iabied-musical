import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { CardSection, CARD_GRADE, DOWN, type Layer, type Wave } from '../../../heroes/sd-cards.ts';
import { Stadium, SEATS, VIEWS, sectionAt, seatIndex, seatFrame } from '../../../heroes/sd-stadium.ts';
import { countTimes, unwatchedAt, project, type CountTimes } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { chorusRegions, chorusPictures, chorusLayers, chorusBoard, FAR_C, MAP_WIN, type ChorusRegions, type ChorusPictures } from './b-chorus.ts';
import { ease, lerp, lerp3, withHeadroom, moneyShot, crowdShot, CROWD, boardArc } from './b-cam.ts';
import { minJerk } from '../../../kit/motion.ts';
/** 0..1 through [a, b] */
const seg01 = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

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
 *   S8 not      → "Shut" (3rd) − 0.1     the three gestures, turned face down one after another; S7 and S8 are ONE
 *                                        camera and one slow push (TREATY_SPAN): the old three angles were near-
 *                                        identical framings cut together, which read as jumps
 *   S9 crane    → "And" − 0.1            three red waves: from behind the west stand's fans, looking across at the
 *                                        far stand, one slow crane up into the floodlight haze over their raised cards
 *   S10 earth   → 72.20                  aerial: the red flips off, the whole bowl becomes the Earth, and on
 *                                        "world" one slow breath runs round it; held through the stomp-claps
 */

// ---------------------------------------------------------------- tweakables
/** the map holds this long past "chip" (its flash) before the cut to the board */
const MAP_HOLD = 0.28;
/** S3b, the board's whole face inserted between the two map shots (sweep 9: off; it flashed 17 words for 0.47 s and
 *  the line jumped low and back high across it; the map holds through "can see it" and the board's own shot, S5 hang,
 *  reads it). true puts it back */
const BOARD_INSERT = false;
/** S3b board (the whole face) and S5 hang (the score row): where on the face the camera aims (board metres, y up
 *  from the face's foot), its lens, and its three-quarter arc from the field's north-east (b-cam `boardArc`: yaw
 *  degrees off square-on, the swing toward it, distance and push in m, how far below the aim; per aspect). Sweep 7:
 *  square-on from 50 m with a 1.2 m slide it read as a flat insert; the arc's dolly slides the stand's rows and the
 *  city past the board */
const BOARD_CAM = {
  face: { y: 6.6, fov: 32, fovP: 32, land: { yaw: 22, swing: 2.5, dist: 52, push: 2, below: 6 }, port: { yaw: 18, swing: 2, dist: 100, push: 3, below: 8 } },
  hang: { y: 4.2, fov: 28, fovP: 28, land: { yaw: 18, swing: 3, dist: 40, push: 2, below: 4 }, port: { yaw: 15, swing: 2.5, dist: 106, push: 4, below: 7 } },
};
/** S2 echo, 9:16 (round 4): the look from the north-west pylon turns `k` of the way from 16:9's point on the pitch to
 *  the far stand's centre, at height `y` m. Aimed at the pitch the narrow frame cut SHUT / IT / DOWN! at its left
 *  edge (HUT / T / OWN, 53.2-54.5). 0 = before. The same move, the same length */
const ECHO_AIM_P = { k: 0.75, y: 6 };
/** the rings shot starts this long before "see" and ends when the rings have closed (≈ "see" + 1.05) */
const RINGS_LEAD = 0.12;
const RINGS_END = (C: ChorusTimes) => C.see + 1.2;
/** the rings shot frames this point of the map (lon, lat: between India and East Asia) and its lens (16:9 degrees;
 *  9:16 a fraction of the money shot's) */
const RINGS_LL: [number, number] = [95, 28];
const RINGS_FOV = { land: 13, porK: 0.62 };
/** 16:9 lenses from inside the crowd: the map, the treaty */
const MAP_FOV = 30;
const TREATY_FOV = 27;
/** 16:9 treaty + gestures: the far stand sits this low in the frame (b-cam crowdShot's headroom; its default is
 *  -0.045), so the two-row "Not a pause, … press / release" hangs in the sky over the stand's top band (round 3: at
 *  -0.045 its "release" row sat on FOR IMMEDIATE RELEASE and WE PROMISE, 60.3-63.8) */
const TREATY_HEADROOM = 0.025;
/** 9:16 breathe: from the SE pylon up the east stand, where it looks and how it drifts */
const BREATHE_P = { target: new THREE.Vector3(62, 14, -30), fov: 62, drift: new THREE.Vector3(-4, 3, -10) };
/** the far stand sits this much of the frame lower than A's opposite view (sky for the lyrics) */
const HEADROOM = 0.085;
/** the site the rings shot looks at (sd-map SITES: 2 = East Asia, 1 = Europe) */
const RING_SITE = 2;
/** grade (on top of CARD_GRADE) */
const GRADE = { ...CARD_GRADE };
/** S9: the crane starts in the west stand (band 1, opposite the far stand) at this row's aisle end (A's rowLevel),
 *  this much over its seated eye height, already looking across at the far stand over the rows in front, and rises
 *  this far (m), drifting this far toward the field (m), in one min-jerk move. (It turned 90° from along the row to
 *  the far stand while rising 24 m in under 3 s, 140–160 px a frame: the polish pass.) No camera kick on the
 *  chant's "down!"s anywhere in the chorus (it was a handheld wobble; the cards carry the hits) */
const CRANE = { band: 1, row: 16, lift: 0.18, rise: 9, toField: 3 };
const CRANE_SHUTTER = 0.25;
/** S10: over the breathing Earth: the camera's height and how far west of centre (m), the point it looks at (m east),
 *  and its slow turn round the bowl (deg over the shot) */
const EARTH_RISE = { up: 46, back: 30, fov: 58 };

// ---------------------------------------------------------------- state
let cards: CardSection;
let st: Stadium;
let board: Scoreboard;
let C: ChorusTimes;
let T: CountTimes;
/** the stunt program per aspect (9:16 re-flows every far-stand picture into the slice it frames), built on first use */
interface Plan {
  R: ChorusRegions;
  P: ChorusPictures;
  layers: Layer[];
  waves: (t: number) => Wave[];
}
const plans = new Map<boolean, Plan>();
function planFor(portrait: boolean): Plan {
  let pl = plans.get(portrait);
  if (pl) return pl;
  const R = chorusRegions('c1', portrait);
  const P = chorusPictures(cards, R, T, { only: 1, flash: C.chip, redUntil: C.and }, portrait);
  // where pre-chorus 1 leaves the stands: the Earth whole on the far stand (C's "you"), the rest down
  const base: Layer[] = [{ t0: -1e9, region: R.map, picture: P.earthFar, tight: true }];
  const { layers, waves } = chorusLayers(R, P, C, base);
  pl = { R, P, layers, waves };
  plans.set(portrait, pl);
  return pl;
}

type ShotId = 'chant' | 'echo' | 'map' | 'board' | 'rings' | 'hang' | 'seals' | 'treaty' | 'notA' | 'notB' | 'notC' | 'crane' | 'earth';
function shotAt(t: number): { id: ShotId; t0: number; t1: number } {
  const cuts: [ShotId, number][] = [
    ['chant', -1e9],
    ['echo', C.echo1 - 0.08],
    ['map', C.every - 0.12],
    ...(BOARD_INSERT ? [['board', C.chip + MAP_HOLD] as [ShotId, number]] : []),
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
    const { R } = planFor(por);
    Object.assign(cin.grade, GRADE);
    let near = 0.2;
    let crowd: { missing: number[]; down: number[] } | null = null;
    switch (sh.id) {
      case 'chant': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, aspect: cin.aspect, push: ease(u), headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (por ? 1 : 1.1 - 0.1 * ease(u)), aperture: v.aperture, focus: v.focus });
        break;
      }
      case 'echo': {
        // 9:16: the look turns toward the far stand's centre so its words are whole in the narrow frame (ECHO_AIM_P)
        const fc = cards.regionCentre(R.far);
        const tg = por ? { x: 22 + (fc.x - 22) * ECHO_AIM_P.k, y: ECHO_AIM_P.y, z: 18 + (fc.z - 18) * ECHO_AIM_P.k } : { x: 22, y: 4, z: 18 };
        const v = VIEWS.pylon(3, { target: tg, portrait: por });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(6, -3, 4)), ease(u)), v.target, { fov: v.fov, aperture: 0 });
        break;
      }
      case 'map': {
        // 16:9 from inside the crowd in the opposite stand (the row in front soft at the foot); 9:16 the balcony aisle
        if (por) {
          const v = moneyShot(VIEWS, { u: FAR_C, portrait: true, aspect: cin.aspect, push: ease(u) });
          cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
        } else {
          const c = crowdShot(FAR_C, cards.regionCentre(R.map), MAP_FOV * (1.04 - 0.04 * ease(u)));
          cin.shot(c.pos, c.target, { fov: MAP_FOV * (1.04 - 0.04 * ease(u)), aperture: c.aperture, focus: c.focus });
          crowd = c;
          near = 0.05;
        }
        break;
      }
      case 'board':
      case 'hang': {
        // the board from the field: its face (the caption names the map) or its score row (UNWATCHED's window being
        // changed), three-quarter from the north-east with one slow dolly in (BOARD_CAM), the north stand's red cards
        // under it (the lyrics sit there, off the plates)
        const b = sh.id === 'board' ? BOARD_CAM.face : BOARD_CAM.hang;
        const a = boardArc(board, { x: 0, y: b.y }, por ? b.port : b.land, ease(u));
        cin.shot(a.pos, a.target, { fov: por ? b.fovP : b.fov, aperture: 0 });
        break;
      }
      case 'rings': {
        // a long lens on the map's east (16:9) or its middle (9:16's window): the sites in Asia
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, aspect: cin.aspect });
        const m = cards.regionMap(R.map);
        const [x, y] = project(RINGS_LL[0], RINGS_LL[1], { x: 0, y: 0, w: m.w, h: m.h }, por ? MAP_WIN.p : MAP_WIN.l);
        const tg = cards.picturePoint(R.map, x / m.w, y / m.h);
        const fov = (por ? v.fov * RINGS_FOV.porK : RINGS_FOV.land) * (1.05 - 0.05 * ease(u));
        const w = withHeadroom({ pos: v.pos, target: tg, fov }, por ? 0 : 0.12);
        cin.shot(w.pos, w.target, { fov, aperture: v.aperture * 0.5, focus: v.pos.distanceTo(tg) });
        break;
      }
      case 'seals': {
        // from the south-west pylon's platform across the bowl: the seals rise section by section round the east
        // stand and the north end (they face the field: an aerial straight down would see only the cards' edges)
        const v = VIEWS.pylon(2, { target: { x: 30, y: 10, z: -40 }, portrait: por, fov: por ? 66 : 50 });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(4, -2, -6)), ease(u)), v.target, { fov: v.fov, aperture: 0 });
        break;
      }
      case 'treaty':
      case 'notA':
      case 'notB':
      case 'notC': {
        // the treaty and the three gestures: one camera, one slow push from "sign" to the third "Shut" (16:9 from
        // inside the crowd, 9:16 the balcony aisle)
        const k = ease(seg01(sub.t, C.sign - 0.12, C.shut3[0] - 0.1));
        if (por) {
          const v = moneyShot(VIEWS, { u: FAR_C, portrait: true, aspect: cin.aspect, push: k });
          cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
        } else {
          const fov = TREATY_FOV * (1.04 - 0.04 * k);
          const c = crowdShot(FAR_C, cards.regionCentre(R.far), fov, TREATY_HEADROOM);
          cin.shot(c.pos, c.target, { fov, aperture: c.aperture, focus: c.focus });
          crowd = c;
          near = 0.05;
        }
        break;
      }
      case 'crane': {
        // from the aisle along a west-stand row at seated eye height (the backs of heads, hats, sleeves, the raised
        // cards' stencilled backs), craning up and turning to the far stand over them, into the floodlit haze
        const sec = sectionAt(FAR_C + 0.5, CRANE.band);
        const rv = VIEWS.rowLevel(sec, CRANE.row, { portrait: por });
        const look = cards.regionCentre(R.far);
        const k = minJerk(u);
        const start = rv.pos.clone().add(new THREE.Vector3(0, CRANE.lift, 0));
        const end = start.clone().add(new THREE.Vector3(0, CRANE.rise, 0)).add(look.clone().sub(rv.pos).setY(0).normalize().multiplyScalar(CRANE.toField));
        const pos = lerp3(start, end, k);
        cin.shot(pos, look, { fov: por ? 56 : 40, aperture: 0.006 * (1 - k), focus: pos.distanceTo(look) });
        near = 0.03;
        break;
      }
      case 'earth': {
        if (por) {
          // 9:16: from the south-east pylon's platform up the east stand (the map) toward the north end: the stands
          // run up the tall frame, the breath running along them
          const v = VIEWS.pylon(1, { target: BREATHE_P.target, portrait: true, fov: BREATHE_P.fov });
          cin.shot(lerp3(v.pos, v.pos.clone().add(BREATHE_P.drift), ease(u)), v.target, { fov: v.fov, aperture: 0 });
          break;
        }
        // from the money shot, up and back over the opposite stand: the map, then the whole bowl round it turned to
        // the Earth's ocean, the breath running round it
        const v0 = moneyShot(VIEWS, { u: FAR_C, portrait: false, fov: 30 });
        const k = ease(u);
        const pos = v0.pos.clone().add(new THREE.Vector3(-EARTH_RISE.back * k, EARTH_RISE.up * k, 0));
        cin.shot(pos, v0.target.clone().add(new THREE.Vector3(-10 * k, -6 * k, 0)), { fov: lerp(v0.fov, EARTH_RISE.fov, k), aperture: 0 });
        break;
      }
    }
    st.pose(cin, sub.t, { near });
    const pl = planFor(por);
    cards.update(cin, sub, { base: DOWN, layers: pl.layers, waves: pl.waves(sub.frameT), missing: crowd?.missing, down: crowd?.down, nearDark: crowd ? 1 : 0 });
    board.update(sub.t, { floods: 1, windows: [1, 1] });
  },
  // the shots from inside the crowd: more lens samples, so the soft heads in front blur smoothly
  samples: (ctx: SectionCtx, t: number) => (!ctx.cin.portrait && ['map', 'treaty', 'notA', 'notB', 'notC'].includes(shotAt(t).id) ? CROWD.samples : 8),
  // the crane turns ~90° in under three seconds: a shorter shutter keeps the heads from smearing
  shutter: (_ctx: SectionCtx, t: number) => (shotAt(t).id === 'crane' ? CRANE_SHUTTER : 0.5),
  lyrics(ctx: SectionCtx, t: number) {
    const sh = shotAt(t);
    // 9:16: the far stand is a band across the middle; the lines sit in the sky just over its rim
    if (ctx.cin.portrait && !['board', 'hang', 'seals', 'crane'].includes(sh.id)) return { ...RALLY, place: 'high' };
    // in the dark sky above the rim, or (aerials, the board) low over the field
    if (sh.id === 'seals') return { ...RALLY, place: 'mid' };
    if (sh.id === 'board' || sh.id === 'hang') return { ...RALLY, place: 'low' };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
