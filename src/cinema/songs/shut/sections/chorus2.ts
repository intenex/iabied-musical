import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { CardSection, CARD_GRADE, DOWN, type Layer, type Wave } from '../../../heroes/sd-cards.ts';
import { Stadium, VIEWS } from '../../../heroes/sd-stadium.ts';
import { countTimes, unwatchedAt, project, CLUSTERS, HIDDEN, type CountTimes } from '../../../heroes/sd-map.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { chorusTimes, type ChorusTimes } from './b-time.ts';
import { chorusRegions, chorusPictures, chorus2Pictures, chorus2Layers, chorusBoard, FAR_C, NORTH_EYE, NORTH_SPAN_P, MAP_WIN, type ChorusRegions, type ChorusPictures } from './b-chorus.ts';
import { ease, lerp, lerp3, moneyShot, withHeadroom, aboutAxis, crowdShot, CROWD, boardArc } from './b-cam.ts';
import { framed } from './a-cams.ts';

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
 *   S11 ring    → "And" − 0.1             (16:9 still in the letter's seat inside the crowd, easing in) the map back,
 *                                         the bowl red, three waves; the island ringed red on the last "down!)"
 *   S12 breathe → 124.67                  high over the west, turning: the red lifts off, the ocean round the map,
 *                                         the breath both ways round the bowl
 */

// ---------------------------------------------------------------- tweakables
const MAP_HOLD = 0.3;
const RINGS_LEAD = 0.12;
const RINGS_END = (C: ChorusTimes) => C.see + 1.2;
/** S5 frames this point of the map (lon, lat; 16:9 the Americas and Africa, 9:16's window Africa and Europe) and its
 *  lens (16:9 degrees; 9:16 a fraction of the money shot's) */
const RINGS_LL = { l: [-35, 12] as [number, number], p: [22, 18] as [number, number] };
const RINGS_FOV = { land: 15, porK: 0.75 };
/** S5's aim, a fraction of the frame (b-cam withHeadroom; - = the frame drops): the stand's foot, its front wall and the
 *  track at the bottom of the frame, where the lines sit 'low', the same spot as the board shots either side (S4, S6),
 *  so a line sung across either cut doesn't jump. Sweep 7: 9:16 was 'high' over the top tier at porK 0.6, the line on
 *  the lower half of Europe's ring (108.2); now a touch wider and dropped, the three rings clear above the lines */
const RINGS_HEADROOM = { land: -0.16, port: -0.08 };
/** S9 → S10: the cut to the letter comes this long before "press" */
const GEST_CUT = 0.35;
/** the meter's needle climbs from "nation" to "sign" (s after each) */
const METER = { from: 0.15, to: 0.35 };
/** the crooked 3 (rad, + = clockwise) */
const CROOKED = 0.13;
const GRADE = { ...CARD_GRADE };
/** (no camera kick on the chant's "down!"s: it was a handheld wobble, the polish pass; the cards carry the hits) */
const HEADROOM = 0.085;
/** 16:9 from inside the crowd: the letter's lens; S11 ring stays in that seat and eases in (`zoom`: the fov's
 *  fraction) and toward the island (`toIsland`: the aim's fraction of the way) */
const LETTER_FOV = 27;
const RING_PUSH = { zoom: 0.22, toIsland: 0.35 };
/** 9:16 letter + ring (one seat, the balcony aisle; the cut between them keeps the framing): the lines sit in the sky
 *  over the stand's rim, the newest line's last row at `lyrics` (a fraction of the frame, bottom-anchored; older lines
 *  rise above it), and the ring's push tightens the lens by `zoom` about the rim (`rim`: its height in the frame at the
 *  cut) so the sky band holds while the island ring closes lower in the frame. Sweep 7: 'high' hung the two-row
 *  "Shut it down!" from 0.17 and the push (the aim to the island, -25%) ate the sky, so the line sat on the top rows
 *  under an empty sky (117.3) */
const RING_P = { zoom: 0.15, rim: 0.2, lyrics: 0.17 };
/** 16:9 letter + ring (one seat): the far stand sits this low in the frame (b-cam crowdShot's headroom, default
 *  -0.045), so the two-row "Not a pause, … press / release" hangs in the sky over the stand (round 3: its "release" row
 *  sat on the seals over A SOMBERLY, 114.5-115.7) */
const LETTER_HEADROOM = 0.025;
/** 9:16: the chant from the SW pylon (a narrower lens, so the stand fills the tall frame) and the breathe from the NE
 *  pylon down the east stand (chorus 1's comes up it from the SE) */
const CHANT_P = { fov: 24 };
/**
 * 9:16's chant shot holds the title whole (sweep 10, round 9; `&sdchant2p=0` shows the before): from the south-west
 * pylon at CHANT_P.fov the stand's near (south) end ran out of the phone's frame, so the first hit of chorus 2 read
 * SHU / I / DOWN! for the whole shot (103.97-105.07). The lens opens to `fov` (24 → 40: the words span about three
 * quarters of the frame) and the aim moves `south` m along the stand toward its near end, so all three words stand
 * inside the frame with a margin each side through the shot's slow push.
 */
const CHANT_WHOLE_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdchant2p') !== '0', fov: 40, south: 11 };
/**
 * 16:9's breathe aerial without the white blobs on the apron (sweep 10, round 9; `&sdbreathedry=0` shows the before):
 * from high over the west the puddles on the apron by the track (sd-stadium's ground: mirror-glossy where it rained)
 * caught two pylons' lamps and stood as two hard white blobs with dark smears beside the track for the whole shot
 * (118.86-124.67). The first run posed the shot dry (`wet` 0.08, the treads too); the second caps the puddles'
 * highlight instead (sd-stadium › PoseOpts.glint, linear): the treads stay as wet as in every other shot and a puddle
 * keeps a dull sheen. 0.06 still showed a grey blob; 0.02 a sheen.
 */
const BREATHE_DRY = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbreathedry') !== '0', glint: 0.02 };
/**
 * 9:16: chorus 2's IT on the phone (sweep 10, round 9, second run; `&sdchantit=0` shows the before): the middle tier's
 * IT came out as two one-card strokes hard against an aisle, the T's bar half in the aisle, so the stand read SHUT /
 * (a scratch) / DOWN!. `bands` are the tiers whose word is set in the typeface on the seats (b-pics › chantSeats, as
 * the intro's 9:16 DOWN!): every letter on seats, no letter across an aisle. A Japanese or Chinese word keeps its
 * old setting (b-pics › CHANT_CJK: ja め reads; zh-Hans 掉 on the seats in the typeface was a blot, so it keeps the dodge).
 */
const CHANT_IT_P = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdchantit') !== '0',
  bands: [1],
  /** the seat type (b-pics › CHANT_LETTERS.seat, the intro's DOWN!: weight 400, stretch to 1.6): heavier and wider, so
   *  IT's two letters stand bold in the section the stand gives them */
  style: { weight: 800, stretch: [2.4, 2.1, 1.8, 1.6, 1.4, 1.2, 1.0], threshold: 0.4 },
};
/**
 * 16:9: chorus 2's IT in bold (sweep 10, round 10; `&sdchantitl=0` shows the before): set by the dodge (b-pics ›
 * dodgeAisles, the type at the box's size) the middle tier's IT came out a thin small mark between a bold SHUT and
 * DOWN! (106.5). `bands` are the tiers whose word is set letter by letter on the measured cells (b-pics ›
 * chantLetters, as chorus 3's SHUT and DOWN!): the tier's full rows, widened up to the chant's stretch, every letter on
 * cards only. A Japanese or Chinese word keeps the dodge (b-pics › CHANT_CJK).
 */
const CHANT_IT_L = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdchantitl') !== '0', bands: [1] };
const BREATHE_P = { target: new THREE.Vector3(60, 12, 34), fov: 62, drift: new THREE.Vector3(-4, 3, 10) };
/** the board from low in the north-east corner of the field: the face (S4) and its lower half, the score row and the
 *  caption whole (S6). `y` the aim on the face (board metres up from its foot), the 16:9 lens, the width (m) 9:16's
 *  lens holds across the narrow frame, and the three-quarter arc (b-cam `boardArc`: yaw degrees off square-on, the
 *  swing toward it, distance and push in m, how far below the aim; per aspect). Sweep 7: square-on it read as a flat
 *  insert; the arc's dolly slides the stand's rows and the city past the board */
const BOARD_CAM = {
  face: { y: 7.3, fov: 32, w: 32, land: { yaw: 24, swing: 2, dist: 52, push: 1.5, below: 7 }, port: { yaw: 20, swing: 2, dist: 94, push: 2.5, below: 9 } },
  low: { y: 3.7, fov: 24, w: 30, land: { yaw: 20, swing: 3, dist: 44, push: 2, below: 4 }, port: { yaw: 16, swing: 2.5, dist: 66, push: 2.5, below: 6 } },
};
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
let C: ChorusTimes;
let T: CountTimes;
/** the stunt program per aspect (9:16 re-flows every picture into the slices it frames), built on first use */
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
  const R = chorusRegions('c2', portrait);
  const P = chorusPictures(cards, R, T, { only: 2, flash: C.chip, redUntil: C.and, chantSeats: CHANT_IT_P.on ? { bands: CHANT_IT_P.bands, style: CHANT_IT_P.style } : undefined, chantLetters: CHANT_IT_L.on ? CHANT_IT_L.bands : undefined }, portrait);
  const P2 = chorus2Pictures(cards, R, [C.nation + METER.from, C.sign + METER.to], portrait);
  // where pre-chorus 2 leaves the stands: the Earth whole on the far stand (every gap filled), the rest down
  const base: Layer[] = [{ t0: -1e9, region: R.map, picture: P.earthFar, tight: true }];
  const { layers, waves } = chorus2Layers(R, P, P2, C, base);
  pl = { R, P, layers, waves };
  plans.set(portrait, pl);
  return pl;
}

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

/** the aim that keeps the point at height `y` of the frame (0 = top) where it was as the lens goes from `fov0` to
 *  `fov1` (degrees): a push that tightens about that line instead of the frame's centre */
function zoomAbout(pos: THREE.Vector3, target: THREE.Vector3, fov0: number, fov1: number, y: number) {
  const d = target.clone().sub(pos);
  const n = (0.5 - y) * 2;
  const th = Math.atan(n * Math.tan(THREE.MathUtils.degToRad(fov0) / 2));
  const tilt = th - Math.atan(n * Math.tan(THREE.MathUtils.degToRad(fov1) / 2));
  const right = d.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  return pos.clone().add(d.applyAxisAngle(right, tilt));
}

/** a map point (lon, lat) on the far stand (world), in this aspect's window */
function mapPoint(R: ChorusRegions, portrait: boolean, lon: number, lat: number) {
  const m = cards.regionMap(R.map);
  const [x, y] = project(lon, lat, { x: 0, y: 0, w: m.w, h: m.h }, portrait ? MAP_WIN.p : MAP_WIN.l);
  return cards.picturePoint(R.map, x / m.w, y / m.h);
}
const islandPoint = (R: ChorusRegions, portrait: boolean) => mapPoint(R, portrait, CLUSTERS[HIDDEN].lon, CLUSTERS[HIDDEN].lat);

/**
 * S2 echo in 16:9 (round 4; `&sdecho2=0` shows the before): from the north-east pylon the far stand, which holds SHUT
 * / IT / DOWN!, sat edge-on at the frame's left and the echo's loudest words played over a grey bowl (105.07-106.43,
 * the film's weakest cut). 16:9 now takes chorus 1's echo angle: the north-west pylon (`pylon`), its look (`target`,
 * world m) and its small drift (`drift`, m over the shot), so the lettered stand faces the lens as the red runs round
 * from it. 9:16 keeps the north-east pylon (its narrow frame reads from there).
 */
const ECHO_FACE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdecho2') !== '0', pylon: 3, target: { x: 22, y: 4, z: 18 }, drift: [6, -3, 4] as [number, number, number] };
/**
 * S2 echo in 9:16 (sweep 10, round 8; `&sdecho2p=0` shows the before): the north-east pylon's look down the bowl put a
 * grey bowl with no words in the phone's frame for the echo (105.07-106.43). 9:16 now takes chorus 1's 9:16 echo: the
 * north-west pylon, its look turned toward the far stand's centre by `k` at height `y` (chorus1 › ECHO_AIM_P), the same
 * drift as 16:9, so SHUT / IT / DOWN! stands whole in the narrow frame as the red runs round from it.
 */
/**
 * 16:9's seat in the crowd for the letter and the ring (114.9-118.87; sweep 10, round 8; `&sdeye=0` shows the before):
 * the heads two rows down were two large dark shapes a third of the frame high over the map. The lens rises `up` m
 * (a seated adult's eye), so they sink to shoulders along the frame's foot; the aim is the same.
 */
const RING_EYE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdeye') !== '0', up: Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('sdeyeup')) || 0.33 };
const ECHO_FACE_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdecho2p') !== '0', k: 0.75, y: 6 };

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    st = await Stadium.get(ctx.cin);
    cards = CardSection.shared(ctx.cin);
    C = chorusTimes(ctx.clock, 'chorus2');
    T = countTimes(ctx.clock);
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
    const { R } = planFor(por);
    Object.assign(cin.grade, GRADE);
    let near = 0.2;
    let crowd: { missing: number[]; down: number[] } | null = null;
    switch (sh.id) {
      case 'chant': {
        // from the south-west pylon's platform, high across the field at the far stand
        // 9:16 (CHANT_WHOLE_P): a wider lens, the aim a little toward the stand's near end: the three words whole
        const whole = por && CHANT_WHOLE_P.on;
        const tg = cards.regionCentre(R.far);
        if (whole) tg.z += CHANT_WHOLE_P.south;
        const v = VIEWS.pylon(2, { target: tg, portrait: por, fov: por ? (whole ? CHANT_WHOLE_P.fov : CHANT_P.fov) : 27 });
        cin.shot(lerp3(v.pos, v.pos.clone().add(new THREE.Vector3(3, -2, -4)), ease(u)), v.target, { fov: v.fov * (1.06 - 0.06 * ease(u)), aperture: 0 });
        break;
      }
      case 'echo': {
        // from the north-east pylon, looking down the bowl to the south: the echo's red runs away round both sides
        // 16:9 (ECHO_FACE): chorus 1's echo angle, from the north-west pylon, so the far stand's chant faces the lens
        if (!por && ECHO_FACE.on) {
          const w = VIEWS.pylon(ECHO_FACE.pylon, { target: ECHO_FACE.target, portrait: false });
          cin.shot(lerp3(w.pos, w.pos.clone().add(new THREE.Vector3(...ECHO_FACE.drift)), ease(u)), w.target, { fov: w.fov, aperture: 0 });
          break;
        }
        if (por && ECHO_FACE_P.on) {
          const fc = cards.regionCentre(R.far);
          const tg = { x: 22 + (fc.x - 22) * ECHO_FACE_P.k, y: ECHO_FACE_P.y, z: 18 + (fc.z - 18) * ECHO_FACE_P.k };
          const w = VIEWS.pylon(ECHO_FACE.pylon, { target: tg, portrait: true });
          cin.shot(lerp3(w.pos, w.pos.clone().add(new THREE.Vector3(...ECHO_FACE.drift)), ease(u)), w.target, { fov: w.fov, aperture: 0 });
          break;
        }
        const v = VIEWS.pylon(0, { target: { x: -10, y: 8, z: 40 }, portrait: por, fov: por ? 70 : 52 });
        cin.shot(v.pos, lerp3(v.target, v.target.clone().add(new THREE.Vector3(-8, 0, 10)), ease(u)), { fov: v.fov, aperture: 0 });
        break;
      }
      case 'map': {
        const v = por
          ? moneyShot(VIEWS, { u: FAR_C, portrait: true, aspect: cin.aspect, push: ease(u) })
          : moneyShot(VIEWS, { u: FAR_C, portrait: false, fov: 31, from: { v: 0.98, lift: 14 }, headroom: HEADROOM });
        cin.shot(v.pos, v.target, { fov: v.fov * (por ? 1 : 1.05 - 0.05 * ease(u)), aperture: v.aperture, focus: v.focus });
        break;
      }
      case 'board':
      case 'hang': {
        // from low in the north-east corner of the field, one slow dolly in (BOARD_CAM): the whole face (the map's
        // name; UNWATCHED 12), then its lower half, the score row and the caption whole (the crooked 3)
        const b = sh.id === 'board' ? BOARD_CAM.face : BOARD_CAM.low;
        const a = boardArc(board, { x: 0, y: b.y }, por ? b.port : b.land, ease(u));
        // 9:16: the lens that holds the board's width `w` (m) across the narrow frame from where the dolly starts
        const fovP = THREE.MathUtils.radToDeg(2 * Math.atan(b.w / 2 / b.port.dist / cin.aspect));
        cin.shot(a.pos, a.target, { fov: por ? fovP : b.fov, aperture: 0 });
        break;
      }
      case 'rings': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, aspect: cin.aspect });
        const ll = por ? RINGS_LL.p : RINGS_LL.l;
        const tg = mapPoint(R, por, ll[0], ll[1]);
        const fov = (por ? v.fov * RINGS_FOV.porK : RINGS_FOV.land) * (1.05 - 0.05 * ease(u));
        const w = withHeadroom({ pos: v.pos, target: tg, fov }, por ? RINGS_HEADROOM.port : RINGS_HEADROOM.land);
        cin.shot(w.pos, w.target, { fov, aperture: v.aperture * 0.5, focus: v.pos.distanceTo(tg) });
        break;
      }
      case 'meter':
      case 'gestures': {
        // from a crane over the pitch's north half, looking up at the north end: the scoreboard's caption over the
        // north end's picture (picture and name in one frame); 9:16 holds the north end's narrower slice
        if (por) {
          const f = framed(NORTH_EYE, NORTH_SPAN_P, cin.aspect, { push: 0.5 + 0.5 * ease(u) });
          cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0 });
          break;
        }
        const pos = NORTH_SHOT.pos.clone().add(new THREE.Vector3(sh.id === 'meter' ? -4 + 3 * ease(u) : 3 - 2 * ease(u), 0, 0));
        cin.shot(pos, NORTH_SHOT.target, { fov: NORTH_SHOT.fov, aperture: 0 });
        break;
      }
      case 'island': {
        const v = moneyShot(VIEWS, { u: FAR_C, portrait: por, aspect: cin.aspect });
        const fov = (por ? v.fov * 0.55 : 16) * (1.06 - 0.06 * ease(u));
        // 16:9: the stand's foot and the track at the bottom of the frame (the lines sit there, off the picture)
        const tg = islandPoint(R, por);
        const w = withHeadroom({ pos: v.pos, target: tg, fov }, por ? 0 : -0.16);
        cin.shot(w.pos, w.target, { fov, aperture: v.aperture * 0.5, focus: v.pos.distanceTo(tg) });
        break;
      }
      case 'letter': {
        // 16:9 from inside the crowd (the row in front soft at the foot); 9:16 the balcony aisle
        if (por) {
          const v = moneyShot(VIEWS, { u: FAR_C, portrait: true, aspect: cin.aspect, push: ease(u) });
          cin.shot(v.pos, v.target, { fov: v.fov, aperture: v.aperture, focus: v.focus });
        } else {
          const fov = LETTER_FOV * (1.04 - 0.04 * ease(u));
          const c = crowdShot(FAR_C, cards.regionCentre(R.far), fov, LETTER_HEADROOM);
          if (RING_EYE.on) c.pos.y += RING_EYE.up;
          cin.shot(c.pos, c.target, { fov, aperture: c.aperture, focus: c.focus });
          crowd = c;
          near = 0.05;
        }
        break;
      }
      case 'ring': {
        // 16:9 low from the opposite stand's front rows, across the field: the map back, the bowl red round it; 9:16
        // the balcony aisle pushing toward the island; its red ring closes on the last "down!)"
        if (por) {
          const v = moneyShot(VIEWS, { u: FAR_C, portrait: true, aspect: cin.aspect });
          const fov = v.fov * (1 - RING_P.zoom * ease(u));
          cin.shot(v.pos, zoomAbout(v.pos, v.target, v.fov, fov, RING_P.rim), { fov, aperture: v.aperture, focus: v.focus });
          break;
        }
        // 16:9 stays in the letter's seat inside the crowd (a cut between the two near-identical framings read as a
        // jump, the polish pass): the same lens, now easing toward the island as the map comes back
        const fov = LETTER_FOV * (1.0 - RING_PUSH.zoom * ease(u));
        const c = crowdShot(FAR_C, lerp3(cards.regionCentre(R.far), islandPoint(R, false), RING_PUSH.toIsland * ease(u)), fov, LETTER_HEADROOM);
        if (RING_EYE.on) c.pos.y += RING_EYE.up;
        cin.shot(c.pos, c.target, { fov, aperture: c.aperture, focus: c.focus });
        crowd = c;
        near = 0.05;
        break;
      }
      case 'breathe': {
        if (por) {
          const v = VIEWS.pylon(0, { target: BREATHE_P.target, portrait: true, fov: BREATHE_P.fov });
          cin.shot(lerp3(v.pos, v.pos.clone().add(BREATHE_P.drift), ease(u)), v.target, { fov: v.fov, aperture: 0 });
          break;
        }
        const yaw = lerp(BREATHE_AIR.yaw0, BREATHE_AIR.yaw1, ease(u));
        const pos = aboutAxis(new THREE.Vector3(-BREATHE_AIR.back, BREATHE_AIR.height, 0), yaw);
        const tg = aboutAxis(new THREE.Vector3(BREATHE_AIR.look, 14, 0), yaw);
        cin.shot(pos, tg, { fov: 52, aperture: 0 });
        break;
      }
    }
    // (16:9's breathe: the puddles' highlight capped, BREATHE_DRY)
    st.pose(cin, sub.t, sh.id === 'breathe' && !por && BREATHE_DRY.on ? { near, glint: BREATHE_DRY.glint } : { near });
    const pl = planFor(por);
    cards.update(cin, sub, { base: DOWN, layers: pl.layers, waves: pl.waves(sub.frameT), missing: crowd?.missing, down: crowd?.down, nearDark: crowd ? 1 : 0 });
    board.update(sub.t, { floods: 1, windows: [1, 1] });
  },
  // the shots from inside the crowd: more lens samples, so the soft heads in front blur smoothly
  samples: (ctx: SectionCtx, t: number) => (!ctx.cin.portrait && (shotAt(t).id === 'letter' || shotAt(t).id === 'ring') ? CROWD.samples : 8),
  lyrics(ctx: SectionCtx, t: number) {
    const sh = shotAt(t);
    // low over the field and track: the board (its plates and captions) and the north end's pictures fill the top
    const por = ctx.cin.portrait;
    // (9:16: low over the pitch: the board's caption names the picture at the top of the frame)
    if (sh.id === 'meter' || sh.id === 'gestures') return { ...RALLY, place: por ? 'low' : NORTH_LYRICS };
    // (S5 rings 'low' in both aspects: the board shots either side are, and its frame keeps the track for them)
    if (sh.id === 'board' || sh.id === 'hang' || sh.id === 'rings') return { ...RALLY, place: 'low' };
    // (S8 island 'low' in both aspects: 9:16 frames the track and pitch under the map, and the meter and gestures
    // either side are 'low', so "Every nation, sign it, mean it" doesn't jump up and down across its two cuts)
    if (sh.id === 'island' || (!por && sh.id === 'breathe')) return { ...RALLY, place: 'low' };
    // (9:16 letter + ring: in the sky over the rim, RING_P)
    if (por && (sh.id === 'letter' || sh.id === 'ring')) return { ...RALLY, place: RING_P.lyrics };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
