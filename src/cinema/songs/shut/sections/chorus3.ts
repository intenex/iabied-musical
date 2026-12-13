import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { RALLY } from '../look.ts';
import { SHARED, E_CHORUS3 } from '../copy.ts';
import { seg, smooth, hit, hash } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VIEWS, PYLONS, bowlPoint, bankOn, type BankState } from '../../../heroes/sd-stadium.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { chorusShot, chorusShotStart, CUT, type ChorusShot } from './e-shots.ts';
import { EWorld, type FieldCard } from './e-world.ts';
import { INK, CARD_GRADE, type CardFrame, type Layer, type Picture, type Region, type Wave } from '../../../heroes/sd-cards.ts';
import { setPool, type ExtraLight } from '../../../heroes/sd-stadium-light.ts';
import { countTimes, mapLayer } from '../../../heroes/sd-map.ts';
import { FAR, FAR_U, FAR_PIC, REST, sealInk, fieldEarth, globeLon, GLOBE, GLOBE_TURN } from './e-pics.ts';
import { chantPic, pausePic, promisePic, releasePic, laidOut, layoutOf, seatInks } from './b-pics.ts';
import { boardArc } from './b-cam.ts';

/**
 * CHORUS 3 · ≈157.59–182.07 · UNWATCHED 0; THE WHOLE WORLD BREATHES (builder E). Storyboard: docs/storyboard-18.md ›
 * CHORUS 3. Brief: docs/book/18-shut-it-down.md (Ch. 13: every chip that could build a smarter AI gathered where
 * observers from many treaty nations count it; every nation on equal terms, checked; not a voluntary gesture).
 * The payoff: the field full of marchers and the stands full. A CAPPELLA from 158.36 (the crowd and the narrator
 * alone) with the floodlights at half; the band slams back in on "Not a pause" (166.27) with every bank at once.
 * Shots (frame-time windows, e-shots.ts):
 *   E1 voices    157.59 → "(Shut" 158.67   over the marchers on the field, floodlights at half: the far stand flips
 *                                          red from the centre out on "Shut", SHUT IT DOWN! by "down!"
 *   E2 echo      → "Every" 160.10          the crowd's echo ripples round the whole bowl from the far side; crane up
 *   E3 map       → "Shut" 162.30           the long lens on the far stand: the map at UNWATCHED 3; the last three
 *                                          clusters pulse on "chip", slide in and are ringed on "see"
 *   E4 zero      → "nation" 164.24         the scoreboard close: the operator lifts the 3 on "(Shut" 162.66 and
 *                                          hangs the 0 on "down!)" 163.26: UNWATCHED 0
 *   E5 nations   → "Not" 165.72            aerial: every section's seal round the bowl at once; stamped on "mean"
 *   E6 gestures  → the band 166.27        the money shot at half light: the first company gesture flips up on the
 *                                          far stand (B's PAUSED · BACK SOON), held at half light to the cut
 *   E6b slam     → +0.75 s                 cut on the band's downbeat ("pause"): every bank comes on at once, the
 *                                          north end from a camera tower on the field: every bank blazing, the
 *                                          scoreboard between the pylons, the haze lit
 *   E7 gestures2 → "Shut" 169.54           back on the far stand, fully lit: PAUSED already face down; WE PROMISE TO
 *                                          BE CAREFUL up on "promise", down; FOR IMMEDIATE RELEASE up on "press",
 *                                          down after "release": all three face down for good (B's pictures)
 *   E8 waves     → "And" 172.46            three red waves round the bowl and across the marchers; crane up
 *   E9 breathe   → 182.07                  the red lifts off for the last time: the stands white (the paper), the
 *                                          marchers inside the track the Earth seen from above (their cards held
 *                                          flat to the sky); on "breathe" the wave runs round the white stands and
 *                                          keeps going; the globe turns a flip frame per beat; a slow aerial
 * Words: copy.ts › SHARED (chant, count, treaty, notThese) and E_CHORUS3. Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** every bank's level through the a cappella; the slam's warm-up (s) when the band comes back */
export const FLOODS = { half: 0.42, dim: 0.18, warm: 0.22 };
/** the flips' spreads (s): the far stand's chant from its centre out, the crowd's echo round the bowl, the map,
 *  the seals going up round the bowl, the red lifting off for the breath */
export const SPREAD = { far: 0.6, echo: 0.9, map: 0.5, seals: 0.7, white: 0.45, lift: 0.8 };
/** the three red waves: laps per second, how long a fan is up (s), the red band's width (u) */
export const WAVES = { lapsPerS: 0.7, span: 0.92, width: 0.32, band: [0.12, 0.17, 0.24] as number[] };
/** E8 waves + E9 breathe's lines: one spot for the one aerial, so nothing moves at the cut. 16:9 'low' (sweep 7: 'high'
 *  made the chant's read-ahead jump up from E7's 'low' at the E7 → E8 cut, 169.49; 'low' lays it over the near stand
 *  and the track, under the Earth); 9:16
 *  bottom-anchored at `port` (a fraction of the frame: the newest line's last row there, older lines rise above it).
 *  (sweep 7: 9:16 E9 was 0.06, the line on the frame's top edge with the scoreboard passing behind it; then 'high' in
 *  both, but as "And let…" arrived the chant's two rows rose their own height into the board, 172.2-172.45; at the
 *  bottom anchor they rise only by the new line's height and stay ~45 px under the board's foot) */
const AERIAL_LYRICS = { land: 'low' as const, port: 0.22 };
/** 9:16's run from E5 nations to E9 breathe: every shot's lines at AERIAL_LYRICS.port, so no line moves at the
 *  nations → gestures → slam → gestures2 → waves cuts. (sweep 7: E6 and E7 sat at 0.1 and the slam at 'high', so
 *  "Not a pause…" jumped ~220 px at 166.27 and 167.02, and the chant's read-ahead dropped ~220 px at the E7 → E8 cut
 *  169.49; E5 'high' laid "Not a pause…" ~210 px above E6's new spot for its 0.1 s read-ahead before 165.72) */
const PORT_RUN = new Set<ChorusShot>(['nations', 'gestures', 'slam', 'gestures2', 'waves', 'breathe']);
/** the breathe wave: laps per second, laps, the sea-blue band's width (u) */
export const BREATH = { lapsPerS: 0.24, laps: 3, width: 0.5, band: 0.085 };
/** the field: how long the marchers take to lay their cards flat to the sky for the globe (s), and the spread of
 *  their start from the centre spot out (s per m) */
export const FIELD_SKY = { dur: 0.7, perM: 0.008, lead: 0.15 };
/** the air round the globe on the field: its width breathes from min to max (m) and back over `beats` beats */
export const AIR = { min: 1.2, max: 7.5, beats: 8 };
/** E8 + E9, straight down through the haze: the beams' cones and the wet treads' reflections of the lamps read as cloud
 *  patches on the stands, so a whisper of beams and dry concrete */
const AERIAL_AIR = { beams: 0.2, wet: 0.08 };
/** E9: the banks trained on the Earth, the white stands falling off round it */
const BREATHE_POOL = { y: 0, inner: 0.42, outer: 1.3, floor: 0.1 };
/**
 * E9 FROM ABOVE AS A NIGHT STADIUM (sweep 10 round 3; the critic: "about 70% of the frame is flat grey ribbed stands in
 * even light"). The banks stay trained on the Earth, and the bowl round it is lit the way a ground is at night seen
 * from the air: each pylon throws a pool on the corner of the stands under it, and between the pools the tiers fall
 * to near dark, so the Earth is the brightest thing in a dark bowl.
 *   pool    the frame's own falloff in this shot (as BREATHE_POOL; a lower `floor` and a nearer `outer`: darker tiers),
 *           `poolP` 9:16's
 *   irr     a pylon pool's irradiance at its middle (× the banks' level); 0 = no pools
 *   cone    its half-angle (rad) and `soft`, the share of the cone that is penumbra (high: no edge, a wash)
 *   v, up   where up the stand it is aimed (0 the front row, 1 the back) and the height of the aim over the seats (m)
 *   reach   the pool's light dies out by this many times the lamp's distance to its aim (so it stays on the stand
 *           and does not wash the track and the pitch beyond it)
 *   color   the lamps' own white
 *   rise    s for the pools and the darker tiers to come up from the shot's start (eased; no pop at the waves' cut)
 * `&sdnight=0`: the shot as before
 */
const NIGHT_BOWL = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdnight') !== '0',
  pool: { y: 0, inner: 0.36, outer: 1.0, floor: 0.04, wide: 1 },
  /** 9:16: the pool as wide as the tall frame (`wide`: its width as a share of its height; the field stands on end there) */
  poolP: { y: 0, inner: 0.36, outer: 1.0, floor: 0.04, wide: 0.52 },
  irr: 1.4,
  cone: 0.26,
  soft: 0.8,
  v: 0.5,
  up: 1,
  reach: 1.5,
  color: '#FFE6C4',
  rise: 2.4,
};
/** the four pylon pools (NIGHT_BOWL): from each pylon's head to the stand nearest it */
let nightPools: { from: THREE.Vector3; dir: THREE.Vector3; dist: number }[] | null = null;
function nightLights(k: number): ExtraLight[] {
  if (!NIGHT_BOWL.on || k <= 0 || NIGHT_BOWL.irr <= 0) return [];
  nightPools ??= PYLONS.map((P) => {
    const from = P.head.clone();
    let best = bowlPoint(0, NIGHT_BOWL.v, NIGHT_BOWL.up);
    let bd = 1e9;
    for (let i = 0; i < 360; i++) {
      const q = bowlPoint(i / 360, NIGHT_BOWL.v, NIGHT_BOWL.up);
      const d = Math.hypot(q.x - from.x, q.z - from.z);
      if (d < bd) (bd = d), (best = q);
    }
    return { from, dir: best.clone().sub(from).normalize(), dist: from.distanceTo(best) };
  });
  // (sd-stadium-light: an extra lamp's light at distance r is power / (1 + (r / range)² / 0.04), gone by its range)
  const gain = 1 + 1 / (NIGHT_BOWL.reach * NIGHT_BOWL.reach * 0.04);
  return nightPools.map((P) => ({ pos: P.from, dir: P.dir, angle: NIGHT_BOWL.cone, penumbra: NIGHT_BOWL.soft, color: NIGHT_BOWL.color, power: NIGHT_BOWL.irr * gain * k, range: P.dist * NIGHT_BOWL.reach }));
}
/** the night round the globe on the field: the share of marchers who are stars, the share of those who change, and how often (s) */
export const SPACE = { stars: 0.045, twinkle: 0.15, twinkleS: 0.9 };
/** the grade: a cappella (cool, dim) and with the band (hot) */
export const GRADE = {
  acapella: { exposure: 0.95, bloom: 0.4, halation: 0.25, saturation: 1.0, contrast: 1.08, vignette: 0.5 },
  band: { exposure: 1.05, bloom: 0.55, halation: 0.35, saturation: 1.08, contrast: 1.1, vignette: 0.42 },
};
/** E6b the slam: the camera tower on the field (height, z), what it looks at (y over the north end), the lens */
export const SLAM_CAM = { y: 9, z: 40, lookY: 34, fov: 58 };
/** the money shot's vertical fov in 9:16 (wide enough that the far stand's picture spans the frame) and 16:9, and
 *  how far below the stand's middle it aims in 16:9 (m) so the field shows under the stand for the lyric */
export const OPP_FOV_P = 50;
export const OPP_FOV_L = 23;
export const OPP_AIM_DOWN = 7;
/** E4: the scoreboard shot (board metres: x right, y up from the face's foot, z out toward the field) */
export const ZERO_CAM = {
  /** board coords the camera aims at (the score row and the caption under it), the lens, and the three-quarter arc
   *  from the field's north-east (b-cam `boardArc`): yaw degrees off square-on (UNWATCHED's window, the 0, on the near
   *  side), the swing toward square-on and the push in (m) before the 0 lands, how far out it stands and how far below
   *  the aim (a look up). Sweep 7: square-on with a 1.2 m offset it read as a flat insert; the arc's dolly slides
   *  the north stand's rows and the city past the board; 16:9 aims at y 4.8 with fov 32 so THE COUNT's header sits
   *  whole under the frame top (at y 3.7, fov 30 its top was sliced off) */
  land: { x: 0, y: 4.8, fov: 32, yaw: 20, swing: 2.5, dist: 38, push: 2.5, below: 2.5 },
  port: { x: 0, y: 5.6, fov: 40, yaw: 17, swing: 2, dist: 84, push: 5, below: 4 },
};
/** E1: over the marchers on a camera mast at the west edge of the field crowd (x, height), the aim above the far
 *  stand's middle (m) and the lens; 9:16 stands higher so the nearest cards stay small at the frame's foot (sweep 7:
 *  at 7.5 m the nearest visible rank stood ~16 m out across the frame's foot, the instanced figures big enough to
 *  read as stiff toys; at 11.5 it is ~25 m out, part of the sea of cards) */
export const VOICES_CAM = { land: { x: -31, y: 4.4, lookUp: -2, fov: 40 }, port: { x: -33, y: 11.5, lookUp: 0, fov: 50 } };
/** E1: the same clear circle for the opening shot over the marchers */
export const VOICES_CLEAR = 1.2;
/** the three gestures on the far stand (s from their words): PAUSED up just before "Not" and down during the slam
 *  (after the band's downbeat); WE PROMISE up before "promise", down before "press"; FOR IMMEDIATE RELEASE up right
 *  after, down after "release" */
export const GESTURE = { pauseUp: -0.15, pauseDown: 0.3, up: -0.3, down: -0.32, releaseUp: -0.12, releaseDown: 0.35 };
/**
 * E1's SHUT, letter by letter (sweep 10, round 9; `&sdshut3=0` on the page's address shows the before): round 8 set
 * this shot's DOWN! on the measured cells; SHUT on the top tier was still drawn straight across the aisles, and its
 * S lost its lower curve to the aisle over the tunnel mouth (16:9 read "ΞHUT" at 158.5). `bands` are the tiers whose
 * word chantPic sets letter by letter here (b-pics › CHANT_LETTERS: 0 the lower tier's DOWN!, 2 the top tier's SHUT),
 * every letter on cards only, an aisle only between two letters. IT (the middle tier) stays as it was: it reads.
 */
const CHANT_SHUT = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdshut3') !== '0', bands: [0, 2] };
/** PAUSED · BACK SOON is laid out on the far stand's measured bands and B's wide content span (b-pics layoutOf), as in
 *  choruses 1 and 2, so its black door spans whole sections aisle to aisle (round 3: on the default span an aisle ran
 *  through the B of BACK, 165.6-166.6). false = the default layout */
export const PAUSE_MEASURED = true;
/** the gestures' words lettered round the aisles, as choruses 1 and 2 (b-pics › standWords; sweep 2026-10-31 #48):
 *  16:9 every gesture on the far stand's measured layout (WE PROMISE / TO BE CAREFUL and FOR IMMEDIATE RELEASE lost
 *  letters to the aisles: "WE PROMI▮SE", "REL▮EASE"); 9:16 laid out in the 9:16 money shot's own frame (a view region,
 *  FAR_PIC_P: they were laid out for 16:9's wider view and ran off the tall frame, "VVE PROMISE", "FOR IMM▮EDIATE
 *  RELEA") with the words lettered on the seats. false = PAUSE_MEASURED alone, one layout for both aspects */
export const GESTURES_LETTERED = true;
/** the shots whose card pictures must read (B's CARD_GRADE), and the a cappella's half-light lift on top of it */
const CARD_SHOTS = new Set<ChorusShot>(['voices', 'echo', 'map', 'nations', 'gestures', 'gestures2', 'waves', 'breathe']);
export const GRADE_CARDS_HALF = { exposure: 1.0 };
/** E2: a high wide over the west of the field, drifting gently up and back (from → to, world m) while the echo runs
 *  round the bowl; it aims at `look`. (It was a 70 m crane up from the marchers in 1.4 s, a swoop at 57–77 px a
 *  frame: the polish pass.) No camera kick on the slam, the waves or the 0's hang either (a handheld wobble; the
 *  floods, the waves and the plate carry those hits) */
export const ECHO_CAM = { from: new THREE.Vector3(-52, 61, 93), to: new THREE.Vector3(-57, 67.3, 100), look: new THREE.Vector3(10, 6, -20) };
/** E2 in 9:16 (round 4): the look turns `k` of the way from ECHO_CAM.look to the far stand's centre, at height `y` m.
 *  Aimed at the field the narrow frame held only a red wedge of the lettered stand at its right edge (158.7-160.0).
 *  0 = before. The same drift, the same length */
const ECHO_AIM_P = { k: 0.72, y: 10 };
/**
 * E8 waves + E9 breathe are ONE aerial move (a cut between two near-identical aerials read as a jump, the polish
 * pass): from the waves' cut over the south-west (`wave`: height m, tilt deg, yaw deg) to the breathe's steep end
 * (`tilt1`, `h1` per aspect [16:9, 9:16], its yaw + `turn`), one min-jerk ending `rise` s after "breathe", then held;
 * `ahead`: the aim's offset north up the frame (m)
 */
/** E5 nations: the pan along the stands rests this long before the cut to the gestures on "Not" (round 3, the camera
 *  probe: it ran 0.24 s past the cut, so the cut came mid-pan, 2.1 / 2.7 px a frame) */
const NATIONS_REST = 0;
export const AERIAL = { wave: { h: 150, tilt: 40, yaw: 30 }, tilt1: 74, h1: [205, 245] as [number, number], rise: 5.0, turn: 9, ahead: 12 };

let T: ETimes;
let W: EWorld;
let CHANT: Picture;
let MAP: (t: number) => Picture;
let GESTURES: Picture[];
/** 9:16's gestures (GESTURES_LETTERED): each one's region and every seat's ink */
let GESTURES_P: { region: Region; inks: Uint8Array | undefined; pic: Picture }[] | null = null;

type Cam = { p: THREE.Vector3; tg: THREE.Vector3; fov: number; ap: number; focus?: number; near?: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the globe's north on the ground for this aspect (north is up in the breathe aerial) */
const northFor = (P: boolean): [number, number] => (P ? [0, -1] : [1, 0]);

function camera(id: ChorusShot, t: number, P: boolean): Cam {
  const t0 = chorusShotStart(T, id);
  const far = bowlPoint(FAR_U.uc, 0.45);
  switch (id) {
    case 'voices': {
      // over the marchers' heads at the west edge of the field crowd, looking across them at the far (east) stand
      const e = smooth(seg(t, t0, T.echoShut1 + 0.2));
      const C = P ? VOICES_CAM.port : VOICES_CAM.land;
      return { p: V(C.x + 2.0 * e, C.y, 8), tg: far.clone().setY(far.y + C.lookUp), fov: C.fov, ap: 0.015, focus: 85 };
    }
    case 'echo': {
      // high over the marchers, drifting up and back: the red runs round the whole bowl
      const e = minJerk(seg(t, t0, T.every1));
      // 9:16: the look turns toward the far stand so its chant is whole in the narrow frame (ECHO_AIM_P)
      const tg = P ? ECHO_CAM.look.clone().lerp(far, ECHO_AIM_P.k).setY(ECHO_AIM_P.y) : ECHO_CAM.look;
      return { p: ECHO_CAM.from.clone().lerp(ECHO_CAM.to, e), tg, fov: P ? 62 : 50, ap: 0.01 };
    }
    case 'map':
    case 'gestures':
    case 'gestures2': {
      // the money shot: the long lens from the west stand at the far stand's picture, aimed a little low so the
      // marchers on the field make a band under the stand for the lyric (never over the picture)
      const v = VIEWS.opposite({ u: FAR_U.uc, portrait: P, fov: P ? OPP_FOV_P : OPP_FOV_L });
      const e = smooth(seg(t, id === 'gestures2' ? chorusShotStart(T, 'gestures') : t0, id === 'map' ? T.shut2 : T.shut3));
      const tg = v.target.clone().setY(v.target.y - (P ? 0 : OPP_AIM_DOWN));
      return { p: v.pos.clone().add(V(0, 0, 1.5 - 3 * e)), tg, fov: v.fov, ap: 0.006, focus: v.focus, near: v.near };
    }
    case 'zero': {
      // the score row with the caption under it: UNWATCHED's window big on the right third, the operator's hands
      // behind it lifting the 3 and hanging the 0; three-quarter from the north-east, a slow dolly in toward the 0
      // that stops before it lands (the plate must read still)
      const L = P ? ZERO_CAM.port : ZERO_CAM.land;
      const a = boardArc(W.board, L, L, smooth(seg(t, t0, T.zero - 0.2)));
      return { p: a.pos, tg: a.target, fov: L.fov, ap: 0.02 };
    }
    case 'nations': {
      // from the south-west pylon's platform across the bowl: the seals of the east stand and the north end, the
      // scoreboard's UNWATCHED 0 over them; a slow pan along the stands
      const e = smooth(seg(t, t0, chorusShotStart(T, 'gestures') - NATIONS_REST));
      const v = VIEWS.pylon(2, { target: V(40 - 10 * e, 14, -40 - 25 * e), portrait: P, fov: P ? 60 : 44 });
      return { p: v.pos, tg: v.target, fov: v.fov, ap: 0.003, near: v.near };
    }
    case 'slam': {
      // the north end from a camera tower on the field: the scoreboard between the two north pylons as every bank
      // comes on at once, the haze in their beams, the marchers' cards below
      const e = smooth(seg(t, t0, t0 + CUT.slamLen));
      return { p: V(0, SLAM_CAM.y, SLAM_CAM.z - 3 * e), tg: V(0, SLAM_CAM.lookY, -150), fov: P ? 70 : SLAM_CAM.fov, ap: 0.004, near: 0.5 };
    }
    case 'waves':
    case 'breathe': {
      // one slow aerial from the waves' cut to the breathe: high over the south-west, the whole bowl, three red waves
      // round it and across the marchers; then on up to steep (not straight down: the far stands' cards still face
      // the lens, so the breath reads as it runs round them), north up the frame, turning a little, and held
      const e = minJerk(seg(t, chorusShotStart(T, 'waves'), T.breathe + AERIAL.rise));
      const w = AERIAL.wave;
      const v = VIEWS.aerial({
        height: w.h + (AERIAL.h1[P ? 1 : 0] - w.h) * e,
        tilt: w.tilt + (AERIAL.tilt1 - w.tilt) * e,
        yaw: w.yaw + ((P ? 0 : 90) + AERIAL.turn - w.yaw) * e,
        target: (P ? V(0, 0, -AERIAL.ahead) : V(AERIAL.ahead, 0, 0)).multiplyScalar(e),
        portrait: P,
      });
      // the camera ends south (9:16) / west (16:9) of the centre, so north is up the frame
      return { p: v.pos, tg: v.target, fov: v.fov, ap: 0.002, near: 1 };
    }
  }
}

// ---------------------------------------------------------------- the cards (B's layers; pure in the frame time)

/** every card in the bowl at frame time ft: the chant, the echo, the map, the 0, the seals, the gestures face
 *  down, the three red waves, the red lifting off and the breath round the white stands */
function cardFrame(ft: number, P = false): CardFrame {
  // a gesture's face: 9:16's own layout (its words on the seats), else the far stand's picture
  const face = (k: number): Pick<Layer, 'region' | 'picture' | 'fn'> => {
    const g = P ? GESTURES_P?.[k] : undefined;
    if (!g) return { region: FAR_PIC, picture: GESTURES[k] };
    const inks = g.inks;
    return inks ? { region: g.region, fn: (i: number) => inks[i] } : { region: g.region, picture: g.pic };
  };
  const layers: Layer[] = [
    // E1: the far stand from its centre out, by voice alone
    { t0: T.shut1 - 0.04, region: FAR_PIC, picture: CHANT, flip: { kind: 'ripple', at: [0.5, 0.5], dur: SPREAD.far }, clean: true },
    // E2: the crowd's echo round the rest of the bowl from the far side
    { t0: T.echoShut1, region: REST, ink: INK.red, flip: { kind: 'round', from: FAR_U.uc, dur: SPREAD.echo, both: true } },
    // E3: the map on the far stand (B's map: the last three clusters ringed on "see")
    { t0: T.every1 - 0.04, region: FAR, picture: MAP, flip: { kind: 'ripple', at: [0.5, 0.5], dur: SPREAD.map } },
    // E4: the chant again, fast
    { t0: T.shut2, region: FAR_PIC, picture: CHANT, flip: { kind: 'cut' }, clean: true },
    // E5: every section's seal at once, stamped on "mean"
    { t0: T.every2, fn: (i) => sealInk(i, false), flip: { kind: 'round', from: FAR_U.uc, dur: SPREAD.seals, both: true } },
    { t0: T.mean, fn: (i) => sealInk(i, true), flip: { kind: 'cut' } },
    // E6–E7: the three gestures on the far stand; each turned face down (the cards' blank backs) on its word
    // E6–E7: the three company gestures flip by on the far stand, one on each stress, each turned face down (the
    // cards' blank backs) on the next beat: for good
    { t0: T.not1 + GESTURE.pauseUp, ...face(0), flip: { kind: 'wipe', dir: 'right', dur: 0.3 }, clean: true },
    { t0: T.band + GESTURE.pauseDown, region: FAR_PIC, ink: INK.stock, flip: { kind: 'wipe', dir: 'down', dur: 0.2 }, clean: true },
    { t0: T.promise + GESTURE.up, ...face(1), flip: { kind: 'wipe', dir: 'right', dur: 0.25 }, clean: true },
    { t0: T.press + GESTURE.down, region: FAR_PIC, ink: INK.stock, flip: { kind: 'wipe', dir: 'down', dur: 0.18 }, clean: true },
    { t0: T.press + GESTURE.releaseUp, ...face(2), flip: { kind: 'wipe', dir: 'right', dur: 0.22 }, clean: true },
    { t0: T.release + GESTURE.releaseDown, region: FAR_PIC, ink: INK.stock, flip: { kind: 'wipe', dir: 'down', dur: 0.2 }, clean: true },
    // E8: the bowl to white for the waves, then red after the third "down!)"
    { t0: T.shut3 - 0.35, ink: INK.white, flip: { kind: 'round', from: FAR_U.uc, dur: SPREAD.white, both: true } },
    { t0: T.e2Down, ink: INK.red, flip: { kind: 'round', from: FAR_U.uc, dur: 0.25, both: true } },
    // E9: the red lifts off for the last time: the paper shows through
    { t0: T.and, ink: INK.white, flip: { kind: 'round', from: FAR_U.uc, dur: SPREAD.lift, both: true } },
  ];
  const waves: Wave[] = [];
  T.waves.forEach((w, k) => {
    if (ft >= w - 0.1 && ft < w + WAVES.span / WAVES.lapsPerS + 0.3)
      waves.push(W.cards.wave(w, WAVES.lapsPerS, { laps: 1, span: WAVES.span, startU: FAR_U.uc, width: WAVES.width, ink: INK.red, band: WAVES.band[k] }));
  });
  if (ft >= T.breathe - 0.1) waves.push(W.cards.wave(T.breathe, BREATH.lapsPerS, { laps: BREATH.laps, startU: FAR_U.uc, width: BREATH.width, ink: INK.sea, band: BREATH.band }));
  return { base: INK.white, layers, waves: waves.slice(-4), lights: { level: 1 } };
}

/** the card frame is the same for every sub-frame of an output frame: build it once (B's card section recomputes
 *  the seats whenever the frame time or the layers array changes) */
let cardsCache: { ft: number; P: boolean; f: CardFrame } | null = null;
function frameCards(ft: number, P = false) {
  if (!cardsCache || cardsCache.ft !== ft || cardsCache.P !== P) cardsCache = { ft, P, f: cardFrame(ft, P) };
  return cardsCache.f;
}

/** the field marcher i's card at frame time ft (the marchers hold the chant's red up until the breath) */
function fieldCard(i: number, x: number, z: number, ft: number, P: boolean, f: FieldCard, lens: THREE.Vector3, clear: number) {
  const sd = hash(i * 0.917);
  if (clear > 0 && Math.hypot(x - lens.x, z - lens.z) < clear) f.visible = false;
  f.front = 'red';
  f.back = 'red';
  f.up = 1;
  // E9: the globe, cards laid flat to the sky from the centre spot out
  const tSky = T.and + FIELD_SKY.lead + Math.hypot(x, z) * FIELD_SKY.perM + sd * 0.12;
  if (ft >= tSky - FIELD_SKY.dur) {
    const lon = frameLon(ft);
    const k = smooth(seg(ft, tSky - FIELD_SKY.dur, tSky));
    f.sky = k;
    f.back = 'white';
    if (k <= 0.5) return;
    f.front = fieldEarth(x, z, lon, northFor(P));
    // the air round the world: a ring of sky-blue cards just outside the globe that breathes in and out, a flip
    // frame per beat (the marchers just outside the globe swap white for ice as it swells)
    if (f.front === 'white') {
      const r = Math.hypot(x - GLOBE.cx, z - GLOBE.cz) - GLOBE.ax;
      if (ft >= T.breathe && r > 0 && r < frameAir(ft)) f.front = 'ice';
      // everyone outside the world is the night it hangs in (sweep 8: it hung in a white confetti): black side up, and
      // one marcher in SPACE.stars holds up the white, a star, a few changing on each beat
      else if (r > 0) f.front = hash(i * 3.31 + (hash(i * 7.7) < SPACE.twinkle ? Math.floor(ft / SPACE.twinkleS) : 0)) < SPACE.stars ? 'white' : 'black';
    }
    return;
  }
  // E8: the waves cross the field from the far (east) side: each one a red card thrown up and lowered
  if (ft >= T.shut3 - 0.1) {
    let up = 0.55;
    for (const w of T.waves) {
      const tw = w + 0.1 + (40 - x) / 90 + sd * 0.05;
      up = Math.max(up, 0.55 + 0.45 * Math.exp(-Math.pow((ft - tw - 0.25) / 0.28, 2)));
    }
    f.up = up;
    return;
  }
}

/** per-frame caches (both depend only on the frame time): the globe's longitude and the air's width */
let lonCache = { ft: NaN, v: 0 };
let airCache = { ft: NaN, v: 0 };
function frameLon(ft: number) {
  if (lonCache.ft !== ft) lonCache = { ft, v: globeLon(ft, T.breathe, GLOBE_TURN.lon0, GLOBE_TURN.step, T.beats) };
  return lonCache.v;
}
function frameAir(ft: number) {
  if (airCache.ft !== ft) airCache = { ft, v: airAt(ft) };
  return airCache.v;
}

/** the breathing air's width (m) round the globe at frame time ft: in and out over AIR.beats beats, stepped per beat */
function airAt(ft: number) {
  let n = 0;
  for (const b of T.beats) if (b > T.breathe + 1e-3 && b <= ft + 1e-3) n++;
  const ph = (n / AIR.beats) * Math.PI * 2;
  return AIR.min + (AIR.max - AIR.min) * (0.5 - 0.5 * Math.cos(ph));
}

/** each floodlight bank at time t: at half through the a cappella, every bank slammed on at once with the band */
function bank(t: number): BankState {
  // the quarter ends with every bank on; on the a cappella's downbeat they drop to half
  if (t < T.acapella) return 1;
  if (t < T.band) return THREE.MathUtils.lerp(1, FLOODS.half, seg(t, T.acapella, T.acapella + FLOODS.dim));
  const on = bankOn(t, T.band, FLOODS.warm);
  return { level: Math.max(FLOODS.half, on.level), ember: on.ember, cold: on.cold * 0.5 };
}


const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = eTimes(ctx);
    W = await EWorld.create(ctx, 'chorus3', { fieldDetail: 'far' });
    // B's pictures (b-pics.ts): the chant a word per band; the three gestures a third of the far stand each; the treaty
    // (round 8: its last word letter by letter on the measured cells, b-pics › CHANT_LETTERS; round 9: SHUT too, CHANT_SHUT)
    const lay = layoutOf(W.cards.regionMap(FAR_PIC), false);
    CHANT = W.cards.picture(FAR_PIC, (p) => chantPic(p, { letters: lay, bands: CHANT_SHUT.on ? CHANT_SHUT.bands : undefined }));
    // B's map, the whole story to its end: the last three clusters slide in and are ringed on chorus 3's "see"
    MAP = mapLayer(W.cards.picture(FAR), countTimes(ctx.clock), { only: 3 });
    GESTURES = [pausePic, promisePic, releasePic].map((paint) =>
      W.cards.picture(FAR_PIC, (p) => paint(GESTURES_LETTERED || (paint === pausePic && PAUSE_MEASURED) ? laidOut(p, lay) : p)),
    );
    if (GESTURES_LETTERED) {
      // 9:16: laid out in the gestures shot's own frame (its camera at the push's middle), the words on the seats
      const v = VIEWS.opposite({ u: FAR_U.uc, portrait: true, fov: OPP_FOV_P });
      const region: Region = { u0: FAR_U.u0, u1: FAR_U.u1, view: { pos: v.pos, target: v.target, fov: v.fov, aspect: 9 / 16 }, name: 'chorus3/far-p' };
      const layP = layoutOf(W.cards.regionMap(region), true, true);
      GESTURES_P = [pausePic, promisePic, releasePic].map((paint) => {
        const pic = paint(laidOut(W.cards.picture(region), layP));
        return { region, inks: seatInks(W.cards, region, pic), pic };
      });
    }
    // the board as chorus 2 left it: WATCHED 21 · UNWATCHED 3
    const B = W.board;
    const steps = SHARED.count.steps;
    B.set('nameL', SHARED.count.watched);
    B.set('nameR', SHARED.count.unwatched);
    B.set('numL', String(steps[0] - steps[2]));
    B.set('numR', String(steps[2]));
    // sweep 7: the head and both long rows stood empty over the score (the E4 close is half empty slots): the count's
    // board as choruses 1 and 2 fill it (b-chorus › chorusBoard): THE COUNT, the map's name, the goal, who counts
    B.set('head', SHARED.count.title, { tone: 'yellow' });
    B.set('line1', SHARED.count.map);
    B.set('line2', SHARED.count.goal);
    B.set('cap', SHARED.count.observers);
    B.hang('numR', String(steps[3]), T.zero, { lift: T.echoShut2 });
    B.hang('numL', String(steps[0]), T.zero + E_CHORUS3.watchedLag);
    B.drop('cap', E_CHORUS3.nationsCap, T.mean);
    B.drop('cap', SHARED.notThese.instead, T.release);
    B.clear('cap', T.breathe);
  },
  update(ctx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const P = cin.portrait;
    const id = chorusShot(T, ft);
    const c = camera(id, t, P);
    const pos = c.p.clone();
    cin.shot(pos, c.tg, { fov: c.fov, focus: c.focus ?? pos.distanceTo(c.tg), aperture: c.ap });

    // E9's night bowl (NIGHT_BOWL): up over `rise` s from the shot's start
    const night = id === 'breathe' && NIGHT_BOWL.on ? smooth(seg(t, chorusShotStart(T, 'breathe'), chorusShotStart(T, 'breathe') + NIGHT_BOWL.rise)) : 0;
    W.update(cin, ctx, sub, {
      extra: nightLights(night),
      banks: () => bank(t),
      stadium: { near: c.near ?? 0.2, ...(id === 'waves' || id === 'breathe' ? AERIAL_AIR : {}) },
      cards: frameCards(ft, P),
      field: (i, x, z, f) => fieldCard(i, x, z, ft, P, f, c.p, id === 'voices' ? VOICES_CLEAR : 0),
      fieldKey: `${ft}/${id}`,
      board: { level: 1 },
    });
    if (id === 'breathe') {
      const a = BREATHE_POOL, b = P ? NIGHT_BOWL.poolP : NIGHT_BOWL.pool;
      setPool({ y: a.y + (b.y - a.y) * night, inner: a.inner + (b.inner - a.inner) * night, outer: a.outer + (b.outer - a.outer) * night, floor: a.floor + (b.floor - a.floor) * night, wide: 1 + (b.wide - 1) * night });
    }

    const g = cin.grade;
    Object.assign(g, ft < T.band ? GRADE.acapella : GRADE.band);
    // where the cards' picture must read, B's card grade (the default bloom veils white cards and pinks the red)
    if (CARD_SHOTS.has(id)) Object.assign(g, CARD_GRADE, ft < T.band ? GRADE_CARDS_HALF : {});
    g.flash = 0.35 * hit(t, T.band, 0.18);
  },
  hud(ctx, t) {
    if (!location.search.includes('edebug')) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#ffcc00';
    c.font = '600 28px monospace';
    c.fillText(`E chorus3 · ${chorusShot(T, t)} · ${t.toFixed(2)}`, 64, 64);
  },
  lyrics: (ctx, t): LyricLook => {
    const id = T ? chorusShot(T, t) : 'voices';
    const P = ctx.cin.portrait;
    if (id === 'zero') return { ...RALLY, place: P ? 0.82 : 'low' };
    // 9:16 E5-E9: one spot for the whole run (PORT_RUN; the gestures' far stand sky, the slam's sky over the board,
    // the aerial under the scoreboard as it climbs)
    if (P && PORT_RUN.has(id)) return { ...RALLY, place: AERIAL_LYRICS.port };
    // the money shots: never over the far stand's picture (low over the field in 16:9, high in the sky in 9:16)
    if (id === 'map' || id === 'gestures' || id === 'gestures2') return { ...RALLY, place: P ? 0.1 : 'low' };
    // 16:9 the nations aerial and the slam 'low' too, over the marchers' cards as the zero before and the gestures
    // either side (sweep 7: 'high' made "Every nation…" jump up at 164.24 and down at 165.72, and "Not a pause…" up at
    // 166.27 and back down at 167.02)
    if (id === 'nations' || id === 'slam') return { ...RALLY, place: 'low' };
    // E8 waves + E9 breathe: the one aerial, one spot (AERIAL_LYRICS)
    if (id === 'waves' || id === 'breathe') return { ...RALLY, place: AERIAL_LYRICS.land };
    return { ...RALLY, place: 'high' };
  },
};
export default section;
