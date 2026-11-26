import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import type { Clock } from '../../motion/video.ts';
import { HALL, setLamps, type Lamp } from './flapboard.ts';
import { loadTTF, BLOCK_FONT, type TTF } from './blocktype.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { RIG, setRig, QBeam, Bulbs, BULB, NBG, qzEnv, qzLacquer, qzGold, qzBrass, qzChrome, qzSatin, qzGlass, lin, type QLamp } from './qz-rig.ts';
import { Deck, Tinsel, Scrim } from './qz-fx.ts';
import { Audience, TvCam, type TvCamPose } from './qz-house.ts';
import { ToteBoard, TOTE } from './qz-board.ts';
import { glyphBulbs, glyphBulbsReady } from './qz-glyph.ts';
import { QZ } from '../songs/quiz/palette.ts';
import { SHARED, STUDIO_WORDS, CHORUS_WORDS } from '../songs/quiz/copy.ts';

/**
 * STUDIO NINE: the whole 1960s colour-TV quiz set of No. 09 "Could a
 * Superintelligence Do That?" as a real 3D world at human scale, and its light
 * (builder A owns it; EVERY section of the film stands in it). One instance
 * per section (build it in your setup, add `studio.group` to ctx.group); heavy
 * assets are cached, so a second instance is cheap.
 *
 * What's in it: a polished black stage DECK that mirrors everything (a real
 * Reflector, so your props reflect too); a turquoise-lacquer and gold
 * PROSCENIUM framed in bulbs; the atomic-age starburst LOGO spelling
 * SHARED.show in extruded marquee letters (each word lights on its own) framed
 * by chasing bulbs; a gold tinsel CURTAIN in a bulb-framed portal that parts;
 * light-box SIGNS (YES, APPLAUSE, OOOH!, ON AIR); the TOTE BOARD (real split-
 * flap rows, ✓/✕ lamps, DING lamps and bell, the WOULD IT? flip panel); the
 * EXHIBIT PLINTH (a turntable under a glass bell jar that rises out of a trap);
 * the frosted SCRIM with three backing singers in silhouette; the BACK DOOR
 * (the upstage wall rolls up like a hangar door); the FLY TOWER with no
 * ceiling (battens, ropes and chasing bulbs climbing into the dark, the far-up
 * sign SHARED.plaques.ceiling); three boxy 1960s TV CAMERAS on pedestals with
 * red tally lights; the dark studio AUDIENCE; and the LIGHT: warm tungsten
 * spots in visible haze, banks that come on one by one, bulbs that bloom.
 *
 * ---------------------------------------------------------------- WORLD (metres, y up, +z toward the audience)
 *   The STAGE: deck top at y = 0; x −8.2 … 8.2; z −6.4 (back) … +3.4 (the apron's front edge). The
 *     apron riser (1.0 m) drops to the HOUSE floor at y = −1.0, where the TV cameras roll and the
 *     audience's raked rows start (z ≈ 8 … 14).
 *   STUDIO.slots: every named place (stage-local; see below). STUDIO.cams: named framings (shoot with
 *     studioCam). Place your things at the slots; ask the director (who asks A) to move a slot.
 *   `studio.stage` (THREE.Group): the deck and everything standing on it. It rides up by `rise`
 *     (metres) in the final chorus: PARENT anything that stands on the set to studio.stage (stage-local
 *     coordinates = the slot coordinates), and it rides with it. `studio.house` (audience, cameras,
 *     the lighting bridge) and the fly tower stay put.
 *   `studio.plinthTop` (Group): the exhibit plinth's turntable top centre (it rises and turns): put
 *     exhibits here (y = 0 is the turntable surface; the bell jar's inside is ~0.8 m wide, ~0.6 m tall).
 *   `studio.outside` (Group): at the back door's opening, bottom centre (0, 0, −6.5), facing the
 *     audience (+z): builder C puts the daylight and the lawn here (it is only visible when door > 0;
 *     the outside runs toward −z).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { QzStudio, STUDIO, studioCam, gradeStudio, studioBeat } from '../../../heroes/qz-studio.ts';
 *   const S = await QzStudio.create(ctx.cin, { reflect?: true, audience?: true });     // setup()
 *   ctx.group.add(S.group);
 *   S.board.land(0, T, 'QUESTION 1').land(1, T2, 'SUNLIGHT').lamp(1, T3, 'yes').compile();  // setup()
 *   // every sub-frame, AFTER cin.shot(...):
 *   S.update(cin, {
 *     t, ...studioBeat(ctx.clock, t),        // beat (continuous beat count: the chases) and kick (0..1 pulse)
 *     rise?: number,                         // metres the set has risen (final chorus). 0
 *     lights?: {                             // each 0..1+ (defaults: the full show look, 1)
 *       foh, down, mid, up, back,            //   the five banks: front-of-house key from the bridge; the downstage,
 *                                            //   midstage and upstage washes from the battens; the backlight
 *       follow,                              //   the follow spot (aim it with `follow`). default 0
 *       exhibit,                             //   cool-white spot on the plinth top. default 0
 *       spill,                               //   the logo's warm bulb spill on the stage. default 1
 *       work,                                //   dim grey work light everywhere (black-stage look = 0). default 0
 *     },
 *     follow?: { target: Vector3Like, radius?: number },   // follow-spot target (stage-local) and pool radius (0.9 m)
 *     special?: { pos, target, color, power, angle },      // one extra spot of your own (stage-local): daylight
 *                                                          //   through the back door, a cool wash, etc.
 *     haze?: number,                         // beam density in the air (1)
 *     bulbs?: number,                        // master level of every marquee bulb (1)
 *     chase?: number,                        // 0 steady .. 1 full marquee chase (0.85). chaseSpeed?: steps per beat (2)
 *     logo?: { lit?, words?: number[5], letters?: number, flare?: number, bulbs?: number },
 *            //  lit: all letters (1); words: each word's light (COULD, A, SUPERINTELLIGENCE, DO, THAT?), overrides lit;
 *            //  letters: how many letters are lit, in reading order (spelling), overrides both; flare: white-hot pop;
 *            //  bulbs: the logo's bulb rings (defaults to the brightest word)
 *     signs?: { yes?, yesFlare?, applause?, oooh?, onAir?, ceiling? },   // 0..1 each. yes and onAir default to 1 (the
 *                                            //   show is on air and YES is never off); applause/oooh 0
 *     curtain?: number, curtainV?: number,   // 0 closed .. 1 parted; curtainV = d(curtain)/dt (the strands' swing)
 *     curtainLevel?: number,                 // the tinsel's brightness (1); ~0.4 = a singer's look, the curtain dim behind her
 *     board?: { lit?, ding?, would?, hood? },// tote board light (1), DING flash 0..1, WOULD IT? flip 0 (front) .. 1 (back)
 *     plinth?: { rise?, turn?, dome?, glow? },// rise 0 (in the trap, lid shut) .. 1 (up); turn (radians); dome 1 = on
 *                                            //   the turntable .. 0 = flown out of the way; glow: a warm uplight ring
 *     singers?: { lit?, punch?, snap?, sway? },   // scrim backlight (1); punch 0..1 ("Do that!"); snap 0..1; sway amount (1)
 *     audience?: { lean?, hands?, clap?, house?, rim? },  // OOOH! lean, YES! hands up, clapping; house lights; stage rim (1)
 *     cams?: TvCamPose[],                    // per camera { pos?, yaw?, pan?, tilt?, tally?, turret?, screen? }
 *     door?: number,                         // the back door: 0 shut .. 1 rolled up (shows studio.outside)
 *     tower?: number,                        // the fly tower's bulbs and lanterns (0.5); 1 = blazing up into the dark
 *     deck?: { reflect?, blur? },            // mirror strength (1) and softness (1)
 *   })
 *   S.anchor(name) -> world point for HUD callouts: 'logo' | 'word0'…'word4' | 'yes' | 'applause' | 'oooh' | 'onAir'
 *     | 'board' | 'row0'…'row3' | 'lamp1'…'lamp3' | 'would' | 'ding' | 'dingL' | 'dingR' | 'bell' | 'plinth' | 'plinthTop' | 'curtain' | 'scrim'
 *     | 'lectern' | 'podium' | 'mark' | 'floor' | 'ceiling' | 'cam0'…'cam2' (lens) | 'door'
 *   S.cams[i]: TvCam (lensWorld(), tallyWorld(), viewfinder mesh: give its material a map for a live inset)
 *   S.board: the tote board (heroes/qz-board.ts: land/set/riffle/lamp/compile; TOTE sizes)
 *   S.env: the studio reflection map (pass it to your materials; or use qz-rig's qzLacquer/qzBrass/...)
 *   studioCam(cin, name, o?)  shoot a named framing (STUDIO.cams; landscape/portrait aware). o: { rise?, dolly?
 *                             (m toward the target), lift?, fov?, aperture?, focus?, shake? }
 *   studioBeat(clock, t)      -> { beat, kick } for update()
 *   gradeStudio(cin, o?)      the film's showbiz grade (warm highlights, deep turquoise-black shadows, bloom on bulbs)
 *
 * Every light, sign, chase and curtain is a parameter: light the set your own way per shot. The studio
 * also drives heroes/flapboard.ts's light rig (HALL) every update, so any split-flap board you add to
 * the set (builder B's nameplate) is lit with the same lamps. Don't set HALL yourself.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** the stage house's side walls while the back door is open (stage-local m): their inner face (inside the fly tower's
 *  walls, 10.5, and overlapping the back wall's ends), outer face (past the house walls at 11.35-11.65), downstage end
 *  (the tower's front) and top (where the tower's walls begin) */
const WINGS = { x0: 10.45, x1: 11.7, z1: 2.6, top: 8.4 };

// ---------------------------------------------------------------- layout (the layout authority: builder A)
export const STUDIO = {
  deckY: 0,
  floorY: -1.0,
  apronZ: 3.4,
  deck: { x0: -8.2, x1: 8.2, z0: -6.4, z1: 3.4 },
  prosc: { x: 7.4, z: 0.6, y0: 7.6, y1: 8.4, w: 0.9 },
  /** the plinth's turntable top height when fully risen (deck = 0) */
  plinthTopY: 1.0,
  slots: {
    /** the hostess's lectern (feet/base on the deck) and its heading (radians about +y; 0 faces +z) */
    lectern: V3(-3.5, 0, 1.5),
    lecternYaw: 0.3,
    /** the contestant podium */
    podium: V3(3.5, 0, 1.5),
    podiumYaw: -0.3,
    /** centre stage, downstage of the curtain: where the hostess stands to sing the hook to camera */
    mark: V3(0, 0, -0.6),
    /** the curtain's centre line at the deck (she steps through here) */
    curtain: V3(0, 0, -3.15),
    /** the exhibit plinth's trap centre */
    plinth: V3(0, 0, 0.9),
    /** THE FLOOR row (builder E): the rail's footprint centre on the deck, its heading, the length available */
    floor: { pos: V3(0, 0, 2.87), yaw: 0, width: 7.8 },
    /** the tote board: cabinet centre, heading, size */
    board: { pos: V3(-5.3, 2.6, -2.6), yaw: 0.3, w: TOTE.w, h: TOTE.h },
    /** the scrim: bottom centre, heading, size; the singers stand 0.45 m behind it */
    scrim: { pos: V3(5.3, 0.95, -2.7), yaw: -0.3, w: 4.0, h: 2.6 },
    /** the logo's centre and overall size */
    logo: { pos: V3(0, 5.55, -2.7), w: 7.6, h: 3.0 },
    signs: {
      yes: { pos: V3(5.45, 5.65, -2.5), w: 2.8, h: 1.45 },
      applause: { pos: V3(-5.45, 6.0, -2.5), w: 2.7, h: 0.72 },
      oooh: { pos: V3(-5.45, 5.05, -2.5), w: 1.9, h: 0.62 },
      /** hangs in the house from the lighting bridge, facing the audience (house coordinates). (Sweep 8: at y 4.3 it hid APPLAUSE and the logo's first letters in every wide from the back of the house) */
      onAir: { pos: V3(-3.0, 5.6, 7.4), w: 1.7, h: 0.56 },
    },
    /** the curtain portal: centre at the deck, opening size */
    portal: { pos: V3(0, 0, -3.0), w: 4.6, h: 4.0 },
    /** the back door: bottom centre of the opening, size */
    door: { pos: V3(0, 0, -6.5), w: 12, h: 6.5 },
    /** the TV cameras' pedestal feet (house floor) and default headings */
    cams: [
      { pos: V3(-4.4, -1.0, 5.2), yaw: -0.38 },
      { pos: V3(1.35, -1.0, 5.9), yaw: 0.08 },
      { pos: V3(4.6, -1.0, 5.2), yaw: 0.4 },
    ],
    /** the audience: raked rows (row floor height y, row z) and the seat x positions (a centre aisle at x = 0) */
    audience: {
      rows: Array.from({ length: 7 }, (_, r) => ({ z: 8.0 + 0.95 * r, y: -1.0 + 0.4 * r })),
      xs: Array.from({ length: 24 }, (_, i) => -6.9 + i * 0.6).filter((x) => Math.abs(x) > 0.5),
    },
    /** the fly tower: footprint and the far-up ceiling sign */
    tower: { x: 10.5, z0: -6.8, z1: 2.6, y0: 8.4, top: 150, sign: V3(0, 74, -6.7) },
  },
  /** named framings (stage-local, rise 0): pos, target, vertical fov; l = 16:9, p = 9:16 */
  cams: {
    /** from the back of the audience over the heads: the whole show */
    house: { l: { pos: V3(0.6, 2.4, 15.2), tgt: V3(0, 2.6, -2.5), fov: 32 }, p: { pos: V3(0.5, 2.6, 16.5), tgt: V3(0, 3.2, -2.5), fov: 54 } },
    /** the big crane wide: the whole set, audience heads in the foreground */
    wide: { l: { pos: V3(0, 5.2, 12.5), tgt: V3(0, 2.8, -1.5), fov: 40 }, p: { pos: V3(0, 5.6, 14.5), tgt: V3(0, 3.4, -1.5), fov: 64 } },
    /** the hostess at her mark, the logo above and behind her (low, looking up) */
    hostess: { l: { pos: V3(0.9, 0.95, 4.6), tgt: V3(0, 2.2, -0.6), fov: 34 }, p: { pos: V3(0.7, 0.9, 5.4), tgt: V3(0, 2.6, -0.6), fov: 54 } },
    /** the contestant podium */
    podium: { l: { pos: V3(1.3, 1.45, 5.6), tgt: V3(3.5, 1.3, 1.5), fov: 30 }, p: { pos: V3(1.6, 1.5, 6.2), tgt: V3(3.5, 1.5, 1.5), fov: 46 } },
    /** the hostess's lectern */
    lectern: { l: { pos: V3(-1.4, 1.45, 5.6), tgt: V3(-3.5, 1.3, 1.5), fov: 30 }, p: { pos: V3(-1.6, 1.5, 6.2), tgt: V3(-3.5, 1.5, 1.5), fov: 46 } },
    /** close on the plinth top (rise 1) */
    plinth: { l: { pos: V3(0.5, 1.5, 3.6), tgt: V3(0, 1.25, 0.9), fov: 30 }, p: { pos: V3(0.45, 1.55, 4.0), tgt: V3(0, 1.3, 0.9), fov: 44 } },
    /** the tote board */
    board: { l: { pos: V3(-2.6, 2.4, 3.4), tgt: V3(-5.3, 2.5, -2.6), fov: 34 }, p: { pos: V3(-2.9, 2.5, 4.6), tgt: V3(-5.3, 2.6, -2.6), fov: 50 } },
    /** low across the mirror deck to THE FLOOR row on the apron */
    floor: { l: { pos: V3(0.4, 0.35, 6.4), tgt: V3(0, 0.4, 2.8), fov: 34 }, p: { pos: V3(0.4, 0.4, 7.4), tgt: V3(0, 0.5, 2.8), fov: 54 } },
    /** looking straight up the fly tower */
    tower: { l: { pos: V3(0, 1.8, 4.5), tgt: V3(0, 40, -2.0), fov: 50 }, p: { pos: V3(0, 1.8, 4.5), tgt: V3(0, 40, -2.0), fov: 70 } },
  },
};
export type CamName = keyof typeof STUDIO.cams;

// ---------------------------------------------------------------- state
export interface StudioLights {
  foh?: number;
  /** the right front-of-house bank alone, as a share of `foh` (default 1): lower it for a key with a shadow side */
  fohR?: number;
  down?: number;
  mid?: number;
  up?: number;
  back?: number;
  follow?: number;
  exhibit?: number;
  spill?: number;
  work?: number;
}
export interface StudioState {
  t: number;
  beat?: number;
  kick?: number;
  rise?: number;
  lights?: StudioLights;
  follow?: { target: THREE.Vector3Like; radius?: number };
  special?: { pos: THREE.Vector3Like; target: THREE.Vector3Like; color?: THREE.ColorRepresentation; power?: number; angle?: number };
  haze?: number;
  bulbs?: number;
  chase?: number;
  chaseSpeed?: number;
  logo?: { lit?: number; words?: number[]; letters?: number; flare?: number; bulbs?: number };
  signs?: { yes?: number; yesFlare?: number; applause?: number; oooh?: number; onAir?: number; ceiling?: number };
  curtain?: number;
  curtainV?: number;
  curtainLevel?: number;
  board?: { lit?: number; ding?: number; would?: number; hood?: number };
  plinth?: { rise?: number; turn?: number; dome?: number; glow?: number };
  singers?: { lit?: number; punch?: number; snap?: number; sway?: number };
  audience?: { lean?: number; hands?: number; clap?: number; house?: number; rim?: number };
  cams?: (TvCamPose | undefined)[];
  door?: number;
  tower?: number;
  deck?: { reflect?: number; blur?: number };
}

export interface StudioOpts {
  /** the mirror deck (true); false = a plain lacquer deck (cheaper) */
  reflect?: boolean;
  /** build the audience (true) */
  audience?: boolean;
  /** words on the signs and cameras (defaults: copy.ts STUDIO_WORDS) */
  words?: Partial<typeof STUDIO_WORDS>;
  /** the tote board's WOULD IT? panel words (defaults: copy.ts CHORUS_WORDS) */
  panel?: { would?: string; notTonight?: string; see?: string };
}

// ---------------------------------------------------------------- lamps
type LampName = 'fohL' | 'fohR' | 'down' | 'mid' | 'up' | 'back' | 'follow' | 'exhibit' | 'spill' | 'special';
/** the tower's lift lines keep the ceiling sign legible: seen from THE CEILING view's lens (No. 09 br2; `eye`, on the
 *  shaft's centre line), a rope nearer than `near` m whose line crosses the sign (half-width `half` m with a margin)
 *  moves sideways just out of it. Round 3: rope 21, 1.7 m from the lens, was a 7.6 px dark bar over the first E, so the
 *  sign read "THE C ILING" in every frame; the far ropes (1-3 px) stay where they hang. */
const ROPE_CLEAR = { eye: V3(0, 70.5, 3.3), near: 4.2, half: 5.9 };
/** a light box's face (the lettered glass) sits this far in front of its can's front (m), behind the bezel's lip
 *  (0.037). Round 3: it lay exactly on the can's front face, so the two z-fought: the letters switched between lit
 *  glass and dark lacquer pixel by pixel as the lens moved a millimetre, and through the bloom THE CEILING sign
 *  pulsed up to 15 luma levels a frame */
const SIGN_FACE_Z = 0.012;
const LAMP_ORDER: LampName[] = ['fohL', 'fohR', 'down', 'mid', 'up', 'back', 'follow', 'exhibit', 'spill', 'special'];
const TUNGSTEN = lin('#FFC98E');
interface LampDef {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  color: THREE.Color;
  power: number;
  outer: number;
  inner: number;
}
const LAMPS: Record<LampName, LampDef> = {
  fohL: { pos: V3(-5.2, 8.6, 7.6), target: V3(-1.2, 0.9, 0.2), color: TUNGSTEN, power: 1.5, outer: 0.42, inner: 0.18 },
  fohR: { pos: V3(5.2, 8.6, 7.6), target: V3(1.4, 0.9, 0.4), color: TUNGSTEN, power: 1.4, outer: 0.42, inner: 0.18 },
  down: { pos: V3(0, 9.6, 2.4), target: V3(0, 0, 1.2), color: lin('#FFD2A0'), power: 0.9, outer: 0.72, inner: 0.35 },
  mid: { pos: V3(0, 9.8, -0.6), target: V3(0, 0, -1.4), color: lin('#FFD2A0'), power: 0.7, outer: 0.7, inner: 0.32 },
  up: { pos: V3(0, 8.8, 3.6), target: V3(0, 3.6, -2.8), color: lin('#FFDDB0'), power: 0.55, outer: 0.62, inner: 0.3 },
  back: { pos: V3(0, 9.4, -5.6), target: V3(0, 0.4, 1.4), color: lin('#FFE2BE'), power: 1.6, outer: 0.62, inner: 0.25 },
  follow: { pos: V3(1.4, 9.4, 11.5), target: V3(0, 1.0, -0.6), color: lin('#FFF0D8'), power: 2.6, outer: 0.07, inner: 0.045 },
  exhibit: { pos: V3(0.6, 9.4, 2.4), target: V3(0, 1.0, 0.9), color: lin('#E4EEFF'), power: 3.0, outer: 0.11, inner: 0.06 },
  spill: { pos: V3(0, 5.0, -2.2), target: V3(0, 0, 1.2), color: lin('#FFB060'), power: 0.35, outer: 1.0, inner: 0.4 },
  special: { pos: V3(0, 10, 0), target: V3(0, 0, 0), color: lin('#FFFFFF'), power: 0, outer: 0.4, inner: 0.2 },
};

/** visible lanterns: [bank, position (stage-local), aim point] */
function lanternRig() {
  const L: { bank: LampName; pos: THREE.Vector3; aim: THREE.Vector3; beam: boolean }[] = [];
  // the front-of-house bridge over the audience
  for (let i = 0; i < 6; i++) {
    const x = -6.2 + i * 2.48;
    L.push({ bank: x < 0 ? 'fohL' : 'fohR', pos: V3(x, 8.55, 7.6), aim: V3(x * 0.32, 0.8, 0.4), beam: i === 1 || i === 4 });
  }
  // the downstage batten
  for (let i = 0; i < 8; i++) {
    const x = -6.3 + i * 1.8;
    L.push({ bank: 'down', pos: V3(x, 9.55, 2.4), aim: V3(x * 0.75, 0, 1.0 + (i % 2) * 0.6), beam: i % 2 === 1 });
  }
  // the midstage batten
  for (let i = 0; i < 8; i++) {
    const x = -6.3 + i * 1.8;
    L.push({ bank: 'mid', pos: V3(x, 9.75, -0.6), aim: V3(x * 0.8, 0, -1.2 - (i % 2) * 0.5), beam: i % 2 === 0 });
  }
  // the upstage face washes (on a pipe just downstage of the down batten)
  for (let i = 0; i < 6; i++) {
    const x = -6.0 + i * 2.4;
    L.push({ bank: 'up', pos: V3(x, 9.05, 3.4), aim: V3(x * 0.95, 3.2, -2.8), beam: false });
  }
  // the backlights
  for (let i = 0; i < 6; i++) {
    const x = -5.5 + i * 2.2;
    L.push({ bank: 'back', pos: V3(x, 9.5, -5.6), aim: V3(x * 0.55, 0, 1.6), beam: true });
  }
  return L;
}

// ---------------------------------------------------------------- shared assets (built once)
interface Assets {
  ttf: TTF;
}
let assetsP: Promise<Assets> | null = null;
function assets(): Promise<Assets> {
  if (!assetsP)
    assetsP = (async () => {
      await loadCanvasFonts();
      await glyphBulbsReady();
      const ttf = await loadTTF(BLOCK_FONT);
      return { ttf };
    })();
  return assetsP;
}
/**
 * The logo's five lit words (COULD A / SUPERINTELLIGENCE / DO THAT?), each lighting as its English word is sung. A
 * translation gives five space-separated pieces for the three lines; given anything else it's cut by character.
 */
function logoWords(show: string) {
  const w = show.split(' ');
  if (w.length === 5) return w;
  const ch = [...show.replace(/ /g, '')];
  const cuts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => Math.round(f * ch.length));
  return cuts.slice(0, 5).map((a, i) => ch.slice(a, cuts[i + 1]).join(''));
}

const letterCache = new Map<string, THREE.BufferGeometry>();
/** an extruded marquee letter, cap height 1: group 0 = the faces, group 1 = the sides/bevels */
function letterGeo(ttf: TTF, ch: string, depth = 0.16) {
  const key = `${ch}|${depth}`;
  let g = letterCache.get(key);
  if (g) return g;
  const shapes = ttf.shapes(ch);
  g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelOffset: -0.008, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth);
  g.computeVertexNormals();
  letterCache.set(key, g);
  return g;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** a light-box face: the words in white on black (an emissive map), laid out with kit/fit */
function signFace(text: string, id: string, aspect: number, o: { family?: string; weight?: number; italic?: boolean } = {}) {
  const H = 256;
  const W = Math.round(H * aspect);
  return canvasTex(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    // the coloured glass glows a little everywhere, brightest over each bulb behind the diffuser
    const nb = Math.max(2, Math.round(aspect * 1.4));
    for (let i = 0; i < nb; i++) {
      const x = ((i + 0.5) / nb) * W;
      const gr = c.createRadialGradient(x, H * 0.5, 0, x, H * 0.5, H * 0.75);
      gr.addColorStop(0, 'rgba(255,255,255,0.2)');
      gr.addColorStop(1, 'rgba(255,255,255,0.0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, W, H);
    }
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    const r = fitText(c, text, { x: 18, y: 18, w: W - 36, h: H - 36 }, { id, family: o.family ?? CF.display, weight: o.weight ?? 900, italic: o.italic, maxSize: 210, minSize: 30, upper: true, align: 'center', valign: 'middle', maxLines: 2, tracking: 0.06, padding: Math.round(H * 0.08) });
    drawFitted(c, r);
    // the letters are hottest over the bulbs too (an uneven, incandescent fill)
    c.globalCompositeOperation = 'multiply';
    const g2 = c.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i <= nb * 2; i++) g2.addColorStop(i / (nb * 2), i % 2 ? 'rgb(255,255,255)' : 'rgb(200,200,200)');
    c.fillStyle = g2;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  });
}

// ---------------------------------------------------------------- the studio
interface Letter {
  mesh: THREE.Mesh;
  face: THREE.MeshStandardMaterial;
  word: number;
  idx: number;
}
interface LightBox {
  group: THREE.Group;
  face: THREE.MeshStandardMaterial;
  color: THREE.Color;
}

export class QzStudio {
  readonly group = new THREE.Group();
  readonly stage = new THREE.Group();
  readonly house = new THREE.Group();
  readonly tower = new THREE.Group();
  readonly plinthTop = new THREE.Group();
  /** the front-of-house lighting bridge (a truss over the front rows) */
  readonly bridge = new THREE.Group();
  /** what hangs in the house's air with it: the truss, its front-of-house lanterns, the ON AIR box */
  private bridgeParts: THREE.Object3D[] = [this.bridge];
  private onAirGroup!: THREE.Object3D;
  private onAirWires: THREE.Mesh[] = [];
  readonly outside = new THREE.Group();
  readonly env: THREE.Texture;
  board!: ToteBoard;
  cams: TvCam[] = [];
  private bulbs = new Bulbs();
  private deck!: Deck;
  private lamps = new Map<LampName, { L: QLamp; spot: THREE.SpotLight; def: LampDef }>();
  private lanterns: { bank: LampName; pos: THREE.Vector3; aim: THREE.Vector3; beam?: QBeam; lens: number }[] = [];
  private lensMats = new Map<LampName, THREE.MeshStandardMaterial>();
  private hemi!: THREE.HemisphereLight;
  private letters: Letter[] = [];
  private wordAnchors: THREE.Vector3[] = [];
  private yesLetters: THREE.MeshStandardMaterial[] = [];
  private signs = new Map<string, LightBox>();
  private tinsel!: Tinsel;
  private scrim!: Scrim;
  private plinthCol = new THREE.Group();
  private dome = new THREE.Group();
  private trapDoors: THREE.Mesh[] = [];
  private plinthGlow!: THREE.MeshStandardMaterial;
  private doorSlats: THREE.InstancedMesh | null = null;
  private audience: Audience | null = null;
  /** show or hide the house's people (seen from behind: rim-lit silhouettes; the seats stay). Outro E1 turns round onto
   *  the house and seats heroes/qz-crowd.ts's carved puppets in their place */
  audiencePeople(on: boolean) {
    this.audience?.showPeople(on);
  }
  private boardGroup = new THREE.Group();
  private scrimGroup = new THREE.Group();
  private logoGroup = new THREE.Group();
  private ceilingSign!: LightBox;
  private towerLens!: THREE.MeshStandardMaterial;
  private workLight!: THREE.HemisphereLight;
  private towerFly: { mesh: THREE.InstancedMesh; k: number; row: number; x: number; y: number; z: number }[] = [];
  private towerRows: number[] = [];
  private towerRopes: { x: number; z: number }[] = [];
  private ropeMesh!: THREE.InstancedMesh;
  private towerClear = -1;

  private constructor(cin: Cinema) {
    this.env = qzEnv(cin.renderer);
    this.group.add(this.stage, this.house, this.tower);
    cin.camera.layers.enable(1);
  }

  static async create(cin: Cinema, o: StudioOpts = {}) {
    const A = await assets();
    const S = new QzStudio(cin);
    await S.build(cin, A, o);
    return S;
  }

  // ================================================================ build
  private async build(cin: Cinema, A: Assets, o: StudioOpts) {
    const env = this.env;
    const words = { ...STUDIO_WORDS, ...(o.words ?? {}) };
    const lacT = qzLacquer(QZ.turquoise, env, { roughness: 0.3 });
    const lacTD = qzLacquer(QZ.turquoiseDeep, env, { roughness: 0.34 });
    const lacBlack = qzLacquer('#0B0C10', env, { roughness: 0.36, env: 0.6 });
    const lacTan = qzLacquer(QZ.tangerine, env, { roughness: 0.32 });
    const gold = qzGold(env);
    const chrome = qzChrome(env);
    const satinDark = qzSatin('#141416', env, { roughness: 0.9, env: 0.08 });
    const B = this.bulbs;
    const D = STUDIO.deck;

    // ---- the deck (mirror), the riser, the stage sides
    this.deck = new Deck(D.x1 - D.x0, D.z1 - D.z0, { w: cin.pxW, h: cin.pxH }, o.reflect ?? true);
    this.deck.mesh.position.set((D.x0 + D.x1) / 2, 0, (D.z0 + D.z1) / 2);
    this.stage.add(this.deck.mesh);
    const riserH = -STUDIO.floorY;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(D.x1 - D.x0, riserH, 0.1), lacTD);
    riser.position.set(0, -riserH / 2, D.z1 - 0.05);
    this.stage.add(riser);
    const nosing = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, D.x1 - D.x0, 12), gold);
    nosing.rotation.z = Math.PI / 2;
    nosing.position.set(0, -0.03, D.z1 + 0.01);
    this.stage.add(nosing);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(D.x1 - D.x0, 0.12, 0.12), lacBlack);
    kick.position.set(0, STUDIO.floorY + 0.06, D.z1 + 0.01);
    this.stage.add(kick);
    // a strip of bulbs along the riser (the apron's footlight row)
    B.line([V3(D.x0 + 0.3, -0.16, D.z1 + 0.02), V3(D.x1 - 0.3, -0.16, D.z1 + 0.02)], V3(0, 0, 1), BULB.riser, 0.3, 0.03);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.1, riserH, D.z1 - D.z0), lacBlack);
      side.position.set(sx * D.x1, -riserH / 2, (D.z0 + D.z1) / 2);
      this.stage.add(side);
    }
    // spike marks on the deck: gold tape at the hostess's mark and the trap
    const tape = qzSatin(QZ.gold, env, { roughness: 0.5, emissive: QZ.gold, emissiveIntensity: 0.05 });
    for (const [x, z, w, d] of [
      [0, -0.6, 0.3, 0.04],
      [0, -0.6, 0.04, 0.2],
    ] as [number, number, number, number][]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tape);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.002, z);
      this.stage.add(m);
    }

    // ---- the proscenium: turquoise lacquer posts and header, gold mouldings, bulbs on the inner edge
    const P = STUDIO.prosc;
    const postH = P.y1;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(P.w, postH, 0.7, 4, 0.08), lacT);
      post.position.set(sx * P.x, postH / 2, P.z);
      this.stage.add(post);
      // fluted gold pilaster face
      for (let k = -1; k <= 1; k++) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, postH - 0.6, 10), gold);
        f.position.set(sx * P.x + k * 0.22, postH / 2, P.z + 0.37);
        this.stage.add(f);
      }
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(P.w + 0.24, 0.5, 0.9, 3, 0.05), lacBlack);
      plinth.position.set(sx * P.x, 0.25, P.z);
      this.stage.add(plinth);
      // bulbs up the inner edge of each post
      B.line([V3(sx * (P.x - P.w / 2 - 0.02), 0.7, P.z + 0.2), V3(sx * (P.x - P.w / 2 - 0.02), P.y0 - 0.1, P.z + 0.2)], V3(-sx, 0, 0.6), BULB.prosc, 0.32, 0.04);
    }
    const header = new THREE.Mesh(new RoundedBoxGeometry(2 * P.x + P.w, P.y1 - P.y0, 0.7, 4, 0.08), lacT);
    header.position.set(0, (P.y0 + P.y1) / 2, P.z);
    this.stage.add(header);
    for (const y of [P.y0 + 0.08, P.y1 - 0.08]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2 * P.x + P.w, 12), gold);
      m.rotation.z = Math.PI / 2;
      m.position.set(0, y, P.z + 0.37);
      this.stage.add(m);
    }
    const tanStripe = new THREE.Mesh(new THREE.BoxGeometry(2 * P.x + P.w - 0.2, 0.18, 0.04), lacTan);
    tanStripe.position.set(0, (P.y0 + P.y1) / 2, P.z + 0.36);
    this.stage.add(tanStripe);
    B.line([V3(-P.x + P.w / 2 + 0.2, P.y0 - 0.06, P.z + 0.2), V3(P.x - P.w / 2 - 0.2, P.y0 - 0.06, P.z + 0.2)], V3(0, -0.6, 0.8), BULB.prosc, 0.32, 0.04, false, 30);
    B.line([V3(-P.x - 0.2, (P.y0 + P.y1) / 2 + 0.22, P.z + 0.4), V3(P.x + 0.2, (P.y0 + P.y1) / 2 + 0.22, P.z + 0.4)], V3(0, 0, 1), BULB.prosc, 0.28, 0.035, false, 7);

    // ---- the curtain portal and the tinsel curtain
    const PT = STUDIO.slots.portal;
    const fw = 0.55;
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new RoundedBoxGeometry(fw, PT.h + fw, 0.5, 4, 0.06), lacT);
      jamb.position.set(sx * (PT.w / 2 + fw / 2), (PT.h + fw) / 2, PT.pos.z);
      this.stage.add(jamb);
    }
    const lintel = new THREE.Mesh(new RoundedBoxGeometry(PT.w + 2 * fw, fw, 0.5, 4, 0.06), lacT);
    lintel.position.set(0, PT.h + fw / 2, PT.pos.z);
    this.stage.add(lintel);
    // gold inner reveal
    const rev = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.56), gold);
      m.position.set(x, y, PT.pos.z);
      this.stage.add(m);
    };
    rev(0.06, PT.h, -PT.w / 2 - 0.03, PT.h / 2);
    rev(0.06, PT.h, PT.w / 2 + 0.03, PT.h / 2);
    rev(PT.w + 0.12, 0.06, 0, PT.h + 0.03);
    // a ring of bulbs round the portal's face
    const pz = PT.pos.z + 0.27;
    B.line([V3(-PT.w / 2 - fw / 2, 0.25, pz), V3(-PT.w / 2 - fw / 2, PT.h + fw / 2, pz), V3(PT.w / 2 + fw / 2, PT.h + fw / 2, pz), V3(PT.w / 2 + fw / 2, 0.25, pz)], V3(0, 0, 1), BULB.portal, 0.25, 0.04);
    this.tinsel = new Tinsel(PT.w + 0.2, PT.h + 0.04);
    this.tinsel.mesh.position.set(0, 0, STUDIO.slots.curtain.z);
    this.stage.add(this.tinsel.mesh);
    // the dark backstage behind the portal (a black velour masking)
    const velour = new THREE.Mesh(new THREE.PlaneGeometry(PT.w + 3, PT.h + 2), qzSatin('#060607', env, { roughness: 1, env: 0.02 }));
    velour.position.set(0, (PT.h + 2) / 2, PT.pos.z - 1.6);
    this.stage.add(velour);
    this.velour = velour;

    // ---- the logo
    this.buildLogo(A.ttf, env, gold, lacTD, lacTan);

    // ---- signs
    this.buildSigns(A.ttf, env, words, gold, chrome);

    // ---- the tote board
    const BS = STUDIO.slots.board;
    this.boardGroup.position.copy(BS.pos);
    this.boardGroup.rotation.y = BS.yaw;
    this.stage.add(this.boardGroup);
    this.boardGroup.updateMatrix();
    const bm = this.boardGroup.matrix.clone();
    const bn = new THREE.Matrix3().setFromMatrix4(bm);
    const panel = { ...CHORUS_WORDS, ...(o.panel ?? {}) };
    this.board = await ToteBoard.create(env, { would: panel.would, notTonight: panel.notTonight, see: panel.see }, B, (p) => p.clone().applyMatrix4(bm), (n) => n.clone().applyMatrix3(bn).normalize());
    this.boardGroup.add(this.board.group);
    // its stand: two lacquer legs to the deck
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new RoundedBoxGeometry(0.3, BS.pos.y - TOTE.h / 2 + 0.1, 0.3, 2, 0.04), lacBlack);
      leg.position.set(sx * 1.4, -(BS.pos.y - TOTE.h / 2) / 2 - 0.06, -0.25);
      this.boardGroup.add(leg);
    }

    // ---- the scrim and its singers
    const SC = STUDIO.slots.scrim;
    this.scrimGroup.position.copy(SC.pos);
    this.scrimGroup.rotation.y = SC.yaw;
    this.stage.add(this.scrimGroup);
    this.scrim = new Scrim(SC.w, SC.h);
    this.scrimGroup.add(this.scrim.mesh);
    const sf = 0.14;
    const frame = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.18, 2, 0.03), gold);
      m.position.set(x, y, 0);
      this.scrimGroup.add(m);
    };
    frame(sf, SC.h + 2 * sf, -SC.w / 2 - sf / 2, SC.h / 2);
    frame(sf, SC.h + 2 * sf, SC.w / 2 + sf / 2, SC.h / 2);
    frame(SC.w + 2 * sf, sf, 0, SC.h + sf / 2);
    frame(SC.w + 2 * sf, sf, 0, -sf / 2);
    const scrimBase = new THREE.Mesh(new RoundedBoxGeometry(SC.w + 0.6, SC.pos.y, 0.7, 3, 0.05), lacTD);
    scrimBase.position.set(0, -SC.pos.y / 2, 0);
    this.scrimGroup.add(scrimBase);
    this.scrimGroup.updateMatrix();
    const sm = this.scrimGroup.matrix.clone();
    const sn = V3(0, 0, 1).applyMatrix3(new THREE.Matrix3().setFromMatrix4(sm)).normalize();
    B.line([V3(-SC.w / 2 - sf / 2, -0.25, 0.1), V3(SC.w / 2 + sf / 2, -0.25, 0.1)].map((p) => p.applyMatrix4(sm)), sn, BULB.scrim, 0.22, 0.032);

    // ---- the exhibit plinth
    this.buildPlinth(env, lacT, gold, chrome, lacBlack);

    // ---- the back wall and the door
    this.buildBack(env, satinDark, chrome);

    // ---- the fly tower
    this.buildTower(env, satinDark, chrome);

    // ---- the house: floor, walls, the lighting bridge, cameras, audience
    this.buildHouse(cin, env, satinDark, chrome, words, o.audience ?? true);

    // ---- the light rig
    this.buildLights(env, chrome);

    // ---- every bulb, in one instanced mesh (on the stage: they ride with it)
    B.build(env);
    // the pool of light each bulb throws on what it is mounted on (found against the finished stage)
    const skirt = B.skirts(this.stage);
    this.stage.add(B.mesh, B.sockets);
    if (skirt) this.stage.add(skirt);
  }

  private velour!: THREE.Mesh;
  private wings: THREE.Mesh[] = [];

  /** a marquee channel letter: painted face, gold return, bulbs down every stroke (bulbs in group g) */
  private channelLetter(ttf: TTF, env: THREE.Texture, ch: string, cap: number, at: THREE.Vector3, parent: THREE.Group, face: THREE.MeshStandardMaterial, side: THREE.Material, g: number, i0: number, spacing = 0.15, bulbR = 0.026) {
    const mesh = new THREE.Mesh(letterGeo(ttf, ch, 0.22), [face, side]);
    mesh.scale.setScalar(cap);
    mesh.position.copy(at);
    parent.add(mesh);
    parent.updateMatrixWorld(true);
    // bulbs (stage-local positions: parent -> stage)
    const toStage = new THREE.Matrix4().copy(this.stage.matrixWorld).invert().multiply(parent.matrixWorld);
    const n = V3(0, 0, 1).transformDirection(toStage);
    let k = i0;
    for (const q of glyphBulbs(ch, spacing)) {
      const p = V3(at.x + q.x * cap, at.y + q.y * cap, at.z + 0.012).applyMatrix4(toStage);
      this.bulbs.add(p, n, g, k++, bulbR);
    }
    return { mesh, n: k - i0 };
  }

  private buildLogo(ttf: TTF, env: THREE.Texture, gold: THREE.Material, lacTD: THREE.Material, lacTan: THREE.Material) {
    const L = STUDIO.slots.logo;
    const g = this.logoGroup;
    g.position.copy(L.pos);
    this.stage.add(g);
    this.stage.updateMatrixWorld(true);
    const words = logoWords(SHARED.show);
    // three lines: COULD A / SUPERINTELLIGENCE / DO THAT?
    const lines: number[][] = [[0, 1], [2], [3, 4]];
    const caps = [0.5, 0.7, 0.5];
    const ys = [0.98, 0.04, -0.94];
    const track = 0.09;
    const side = qzGold(env, { roughness: 0.32 });
    const B = this.bulbs;
    let idx = 0;
    const wordBox: { x0: number; x1: number; y: number; h: number; w: number }[] = [];
    lines.forEach((ws, li) => {
      const cap = caps[li];
      const gap = cap * 0.85;
      const widths = ws.map((wi) => [...words[wi]].reduce((a, ch) => a + ttf.adv(ch) + track, -track) * cap);
      const total = widths.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
      let x = -total / 2;
      ws.forEach((wi, k) => {
        const w = widths[k];
        wordBox[wi] = { x0: x, x1: x + w, y: ys[li], h: cap, w };
        let cx = x;
        let bi = 0;
        for (const ch of words[wi]) {
          // painted enamel faces: cream on the big word, tangerine-banded lines cream too (the bulbs carry the colour)
          const face = new THREE.MeshStandardMaterial({ color: lin(li === 1 ? '#F4E8CF' : '#F8EEDA'), roughness: 0.42, emissive: lin(QZ.bulb), emissiveIntensity: 0, envMap: env, envMapIntensity: 0.55 });
          const r = this.channelLetter(ttf, env, ch, cap, V3(cx, ys[li] - cap / 2, 0.24), g, face, side, BULB.word0 + wi, bi, 0.17, li === 1 ? 0.024 : 0.02);
          bi += r.n;
          this.letters.push({ mesh: r.mesh, face, word: wi, idx: idx++ });
          cx += (ttf.adv(ch) + track) * cap;
        }
        this.wordAnchors[wi] = V3(x + w / 2, ys[li], 0.3);
        x += w + gap;
      });
    });
    // tangerine lacquer banners behind the two small lines, gold-edged
    for (const li of [0, 2]) {
      const ws = lines[li];
      const x0 = wordBox[ws[0]].x0;
      const x1 = wordBox[ws[ws.length - 1]].x1;
      const cap = caps[li];
      const pw = x1 - x0 + cap * 0.9;
      const ph = cap * 1.5;
      const shape = new THREE.Shape();
      const r = ph * 0.5;
      shape.moveTo(-pw / 2 + r, -ph / 2);
      shape.lineTo(pw / 2 - r, -ph / 2);
      shape.absarc(pw / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
      shape.lineTo(-pw / 2 + r, ph / 2);
      shape.absarc(-pw / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
      const pg = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
      const m = new THREE.Mesh(pg, [lacTan, gold]);
      m.position.set((x0 + x1) / 2, ys[li], 0.04);
      g.add(m);
    }
    // the big atomic backing: a deep teal oval in a stepped gold rim, a chasing ring of bulbs
    const rx = L.w / 2 + 0.15;
    const ry = L.h / 2 + 0.25;
    const ovalShape = (ax: number, ay: number) => {
      const o = new THREE.Shape();
      o.absellipse(0, 0, ax, ay, 0, Math.PI * 2, false, 0);
      return o;
    };
    const rim = ovalShape(rx + 0.16, ry + 0.16);
    rim.holes.push(ovalShape(rx - 0.02, ry - 0.02) as unknown as THREE.Path);
    const rimM = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 96 }), gold);
    rimM.position.z = -0.24;
    g.add(rimM);
    const og = new THREE.ExtrudeGeometry(ovalShape(rx, ry), { depth: 0.1, bevelEnabled: false, curveSegments: 96 });
    const om = new THREE.Mesh(og, qzLacquer('#0A2A2C', env, { roughness: 0.22, env: 0.7 }));
    om.position.z = -0.3;
    g.add(om);
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < 160; k++) {
      const a = (k / 160) * Math.PI * 2;
      ring.push(V3(Math.cos(a) * (rx + 0.07), Math.sin(a) * (ry + 0.07), -0.04).add(g.position));
    }
    B.line(ring, V3(0, 0, 1), BULB.logoRing, 0.17, 0.032, true);
    // the starburst: bold faceted gold spikes (eight long, eight short) behind the oval, a sputnik ball on each long tip
    const nSp = 16;
    const ballM = qzGold(env, { roughness: 0.18 });
    for (let k = 0; k < nSp; k++) {
      const a = (k / nSp) * Math.PI * 2 + Math.PI / 16;
      const long = k % 2 === 0;
      const re = Math.hypot(Math.cos(a) * rx, Math.sin(a) * ry);
      const len = re + (long ? 1.2 : 0.62);
      const w = long ? 0.3 : 0.2;
      const sp = new THREE.Shape();
      sp.moveTo(re * 0.55, -w);
      sp.lineTo(len, 0);
      sp.lineTo(re * 0.55, w);
      sp.lineTo(re * 0.45, 0);
      const sg = new THREE.ExtrudeGeometry(sp, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
      const m = new THREE.Mesh(sg, k % 4 === 1 ? lacTan : gold);
      m.rotation.z = a;
      m.position.z = -0.46;
      g.add(m);
      if (long) {
        const tip = V3(Math.cos(a) * (len + 0.06), Math.sin(a) * (len + 0.06), -0.42);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), ballM);
        ball.position.copy(tip);
        g.add(ball);
        B.add(tip.clone().add(V3(0, 0, 0.1)).add(g.position), V3(0, 0, 1), BULB.burst, k, 0.045);
      }
    }
    // the atom: one tilted orbit ring of gold tube round the whole logo, three electrons on it
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 10, 160), gold);
    orbit.scale.set(rx + 0.55, ry + 0.5, 1);
    orbit.rotation.set(0.0, 0.0, 0.12);
    orbit.position.z = -0.1;
    g.add(orbit);
    for (const a of [0.6, 2.7, 4.5]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), ballM);
      e.position.set(Math.cos(a) * (rx + 0.55), Math.sin(a) * (ry + 0.5), -0.1).applyAxisAngle(V3(0, 0, 1), 0.12);
      g.add(e);
    }
    // hung on wires up into the flies
    for (const sx of [-1, 1]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 4, 4), qzChrome(env));
      wire.position.set(sx * 2.2, ry + 2.0, -0.35);
      g.add(wire);
    }
  }

  private buildSigns(ttf: TTF, env: THREE.Texture, words: typeof STUDIO_WORDS, gold: THREE.Material, chrome: THREE.Material) {
    const S = STUDIO.slots.signs;
    const B = this.bulbs;
    // ---- YES: a deep marquee box, channel letters with bulbs, a chasing bulb frame
    {
      const g = new THREE.Group();
      g.position.copy(S.yes.pos);
      g.rotation.y = -0.18;
      this.stage.add(g);
      this.stage.updateMatrixWorld(true);
      const back = new THREE.Mesh(new RoundedBoxGeometry(S.yes.w, S.yes.h, 0.36, 4, 0.06), qzLacquer('#4A0C10', env, { roughness: 0.3, env: 0.6 }));
      back.position.z = -0.18;
      g.add(back);
      for (const [w, h, x, y] of [
        [S.yes.w + 0.04, 0.12, 0, S.yes.h / 2],
        [S.yes.w + 0.04, 0.12, 0, -S.yes.h / 2],
        [0.12, S.yes.h + 0.04, -S.yes.w / 2, 0],
        [0.12, S.yes.h + 0.04, S.yes.w / 2, 0],
      ] as [number, number, number, number][]) {
        const r = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.16, 2, 0.05), gold);
        r.position.set(x, y, 0.02);
        g.add(r);
      }
      const cap = S.yes.h * 0.6;
      const txt = words.signs.yes;
      const track = 0.1;
      const wTot = [...txt].reduce((a, ch) => a + ttf.adv(ch) + track, -track) * cap;
      // fit inside the frame with a margin (3D letters: scale the cap height down if needed)
      const k = Math.min(1, (S.yes.w * 0.74) / wTot);
      let x = (-wTot * k) / 2;
      const side = qzGold(env, { roughness: 0.3 });
      let bi = 0;
      for (const ch of txt) {
        const face = new THREE.MeshStandardMaterial({ color: lin('#F6ECD6'), roughness: 0.4, emissive: lin(QZ.goldHot), emissiveIntensity: 0, envMap: env, envMapIntensity: 0.5 });
        const r = this.channelLetter(ttf, env, ch, cap * k, V3(x, (-cap * k) / 2 - 0.02, 0.24), g, face, side, BULB.yes, bi, 0.15, 0.028);
        bi += r.n;
        this.yesLetters.push(face);
        x += (ttf.adv(ch) + track) * cap * k;
      }
      g.updateMatrix();
      const M = g.matrix;
      const n = V3(0, 0, 1).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M)).normalize();
      const hw = S.yes.w / 2;
      const hh = S.yes.h / 2;
      B.line([V3(-hw, -hh, 0.11), V3(hw, -hh, 0.11), V3(hw, hh, 0.11), V3(-hw, hh, 0.11)].map((p) => p.applyMatrix4(M)), n, BULB.yesFrame, 0.14, 0.03, true);
      this.signs.set('yes', { group: g, face: this.yesLetters[0], color: lin(QZ.goldHot) });
    }
    // ---- light boxes: a deep enamel can, a chrome bezel with screws, an opal face lit by bulbs behind it
    const screwG = new THREE.SphereGeometry(0.018, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    screwG.rotateX(Math.PI / 2);
    const box = (key: string, text: string, pos: THREE.Vector3, w: number, h: number, color: string, glass: string, parent: THREE.Object3D, yaw = 0) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.y = yaw;
      parent.add(g);
      const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.34, 4, 0.06), qzLacquer('#16181B', env, { roughness: 0.42, env: 0.5 }));
      body.position.z = -0.17;
      g.add(body);
      // vent slots along the top of the can
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.02), chrome);
        v.position.set(-w * 0.3 + (i / 7) * w * 0.6, h / 2 + 0.002, -0.17);
        v.rotation.x = Math.PI / 2;
        g.add(v);
      }
      const bez = new THREE.Shape();
      const bw = w + 0.05;
      const bh = h + 0.05;
      bez.moveTo(-bw / 2, -bh / 2);
      bez.lineTo(bw / 2, -bh / 2);
      bez.lineTo(bw / 2, bh / 2);
      bez.lineTo(-bw / 2, bh / 2);
      const hole = new THREE.Path();
      hole.moveTo(-w / 2 + 0.08, -h / 2 + 0.08);
      hole.lineTo(-w / 2 + 0.08, h / 2 - 0.08);
      hole.lineTo(w / 2 - 0.08, h / 2 - 0.08);
      hole.lineTo(w / 2 - 0.08, -h / 2 + 0.08);
      bez.holes.push(hole);
      const bm = new THREE.Mesh(new THREE.ExtrudeGeometry(bez, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), chrome);
      bm.position.z = -0.01;
      g.add(bm);
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const sc = new THREE.Mesh(screwG, chrome);
        sc.position.set(sx * (w / 2 - 0.035), sy * (h / 2 - 0.035), 0.04);
        g.add(sc);
      }
      const tex = signFace(text, `quiz/studio/sign/${key}`, (w - 0.16) / (h - 0.16));
      const face = new THREE.MeshStandardMaterial({ color: lin(glass).multiplyScalar(0.22), roughness: 0.2, emissive: lin(color), emissiveMap: tex, emissiveIntensity: 0, envMap: env, envMapIntensity: 0.9 });
      face.map = tex;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, h - 0.16), face);
      f.position.z = SIGN_FACE_Z;
      g.add(f);
      const lb = { group: g, face, color: lin(color) };
      this.signs.set(key, lb);
      return lb;
    };
    box('applause', words.signs.applause, S.applause.pos, S.applause.w, S.applause.h, '#FFF0D8', '#FFF0D8', this.stage, 0.18);
    box('oooh', words.signs.oooh, S.oooh.pos, S.oooh.w, S.oooh.h, '#FF9A52', QZ.tangerine, this.stage, 0.18);
    const onAir = box('onAir', words.signs.onAir, S.onAir.pos, S.onAir.w, S.onAir.h, '#FF3322', '#FF3322', this.house);
    this.bridgeParts.push(onAir.group);
    this.onAirGroup = onAir.group;
    for (const sx of [-1, 1]) {
      // its two wires, up to the bridge's lower chords (y 8.4)
      const wireL = 8.4 - S.onAir.pos.y;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, wireL, 4), chrome);
      w.position.set(sx * 0.6, wireL / 2, -0.1);
      onAir.group.add(w);
      this.onAirWires.push(w);
    }
    // the far-up ceiling sign in the fly tower
    const T = STUDIO.slots.tower;
    this.ceilingSign = box('ceiling', SHARED.plaques.ceiling, T.sign, 11, 1.1, QZ.cream, QZ.cream, this.tower);
  }

  private buildPlinth(env: THREE.Texture, lacT: THREE.Material, gold: THREE.Material, chrome: THREE.Material, lacBlack: THREE.Material) {
    const PL = STUDIO.slots.plinth;
    const root = new THREE.Group();
    root.position.copy(PL);
    this.stage.add(root);
    // the trap: a brass lip ring, a dark pit, two sliding half-doors just under the deck
    const lip = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 64), qzBrass(env, { roughness: 0.25 }));
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = 0.003;
    root.add(lip);
    const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.6, 48, 1, true), qzSatin('#050505', env, { roughness: 1, env: 0.0, side: THREE.BackSide }));
    pit.position.y = -0.8;
    root.add(pit);
    for (const sx of [-1, 1]) {
      const half = new THREE.Mesh(new THREE.CircleGeometry(0.64, 48, sx < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), qzLacquer('#0B0C10', env, { roughness: 0.3, env: 0.6 }));
      half.rotation.x = -Math.PI / 2;
      half.position.y = -0.004;
      root.add(half);
      this.trapDoors.push(half);
    }
    // the column (lathe: a stepped base, a fluted turquoise shaft with gold bands, a capital) and the turntable
    root.add(this.plinthCol);
    const prof = [
      [0.0, -1.4],
      [0.4, -1.4],
      [0.4, -0.12],
      [0.45, -0.1],
      [0.45, -0.04],
      [0.5, -0.02],
      [0.5, 0.0],
      [0.0, 0.0],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const shaft = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), lacT);
    shaft.position.y = -0.06;
    this.plinthCol.add(shaft);
    for (const y of [-0.9, -0.55, -0.2]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.018, 8, 48), gold);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      this.plinthCol.add(band);
    }
    // glow ring under the turntable (a warm uplight on the exhibit)
    this.plinthGlow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: lin(QZ.bulb), emissiveIntensity: 0, roughness: 0.5 });
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.012, 6, 64), this.plinthGlow);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.07;
    this.plinthCol.add(glowRing);
    // the turntable (turns): brass rim, black velvet top
    const tt = new THREE.Group();
    tt.name = 'turntable';
    this.plinthCol.add(tt);
    const rimM = qzBrass(env, { roughness: 0.22 });
    const rimG = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 64);
    rimG.translate(0, -0.03, 0);
    tt.add(new THREE.Mesh(rimG, rimM));
    const velvet = new THREE.Mesh(new THREE.CircleGeometry(0.46, 64), qzSatin('#0A0A0C', env, { roughness: 0.95, env: 0.05 }));
    velvet.rotation.x = -Math.PI / 2;
    velvet.position.y = 0.001;
    tt.add(velvet);
    // the exhibit anchor
    tt.add(this.plinthTop);
    // the bell jar (glass), its brass foot ring and knob; it can fly up off the turntable
    const jp = [
      [0.44, 0.0],
      [0.44, 0.38],
      [0.42, 0.5],
      [0.36, 0.6],
      [0.25, 0.67],
      [0.1, 0.705],
      [0.0, 0.71],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const jarG = new THREE.LatheGeometry(new THREE.SplineCurve(jp).getPoints(30), 64);
    const jar = new THREE.Mesh(jarG, qzGlass(env, { strength: 1.2 }));
    jar.renderOrder = 4;
    this.dome.add(jar);
    const foot = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.014, 8, 64), rimM);
    foot.rotation.x = Math.PI / 2;
    foot.position.y = 0.012;
    this.dome.add(foot);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), rimM);
    knob.position.y = 0.745;
    this.dome.add(knob);
    this.plinthCol.add(this.dome);
  }

  private buildBack(env: THREE.Texture, satinDark: THREE.Material, chrome: THREE.Material) {
    const DR = STUDIO.slots.door;
    const T = STUDIO.slots.tower;
    const wallM = qzSatin('#0D0D0F', env, { roughness: 0.92, env: 0.05 });
    const z = DR.pos.z;
    const H = 14;
    const sideW = T.x - DR.w / 2;
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(sideW, H, 0.3), wallM);
      w.position.set(sx * (DR.w / 2 + sideW / 2), H / 2 - 1, z - 0.15);
      this.stage.add(w);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(DR.w, H - DR.h, 0.3), wallM);
    top.position.set(0, DR.h + (H - DR.h) / 2 - 1, z - 0.15);
    this.stage.add(top);
    // the stage house's side walls (WINGS), there only while the back door is open (shut, the wings beyond the portal
    // are black anyway): without them the daylight's sky and lawn showed past the back wall's ends, either side of the
    // proscenium, as if the studio had no walls (sweep 7, v3 D1 and F2)
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(WINGS.x1 - WINGS.x0, WINGS.top + 1, WINGS.z1 - (z - 0.3)), wallM);
      w.position.set((sx * (WINGS.x0 + WINGS.x1)) / 2, (WINGS.top - 1) / 2, (WINGS.z1 + z - 0.3) / 2);
      w.visible = false;
      this.stage.add(w);
      this.wings.push(w);
    }
    // the roller door: slats in a frame, a drum housing at the top
    const n = 28;
    const sh = DR.h / n;
    const slatG = new THREE.BoxGeometry(DR.w, sh * 0.94, 0.05);
    const slatM = qzSatin('#2A2C2E', env, { roughness: 0.55, env: 0.4 });
    this.doorSlats = new THREE.InstancedMesh(slatG, slatM, n);
    this.doorSlats.frustumCulled = false;
    this.stage.add(this.doorSlats);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(DR.w + 0.4, 0.7, 0.7, 3, 0.1), satinDark);
    housing.position.set(0, DR.h + 0.35, z + 0.2);
    this.stage.add(housing);
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, DR.h, 0.18), chrome);
      rail.position.set(sx * (DR.w / 2 + 0.07), DR.h / 2, z + 0.05);
      this.stage.add(rail);
    }
    this.outside.position.copy(DR.pos);
    this.stage.add(this.outside);
  }

  private buildTower(env: THREE.Texture, satinDark: THREE.Material, chrome: THREE.Material) {
    const T = STUDIO.slots.tower;
    const brick = qzSatin('#121011', env, { roughness: 0.95, env: 0.04 });
    const H = T.top - T.y0;
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, H, T.z1 - T.z0), brick);
      w.position.set(sx * (T.x + 0.2), T.y0 + H / 2, (T.z0 + T.z1) / 2);
      this.tower.add(w);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(2 * T.x, H, 0.4), brick);
    back.position.set(0, T.y0 + H / 2, T.z0 - 0.2);
    this.tower.add(back);
    // battens (pipes) climbing forever, closer together low down; lanterns on some; ropes up from each
    const pipeG = new THREE.CylinderGeometry(0.03, 0.03, 2 * T.x - 0.6, 8);
    pipeG.rotateZ(Math.PI / 2);
    const ys: number[] = [];
    for (let y = 10.6; y < T.top - 4; ) {
      ys.push(y);
      y += y < 30 ? 1.6 : y < 70 ? 2.6 : 4.2;
    }
    const pipes = new THREE.InstancedMesh(pipeG, chrome, ys.length * 3);
    const m4 = new THREE.Matrix4();
    let k = 0;
    ys.forEach((y, i) => {
      for (let j = 0; j < 3; j++) {
        const z = T.z0 + 1.2 + ((j + (i % 2) * 0.5) / 3) * (T.z1 - T.z0 - 2.2);
        pipes.setMatrixAt(k++, m4.makeTranslation(0, y + j * 0.31, z));
        this.towerFly.push({ mesh: pipes, k: k - 1, row: i, x: 0, y: y + j * 0.31, z });
      }
    });
    this.towerRows = ys;
    pipes.frustumCulled = false;
    pipes.layers.set(1);
    this.tower.add(pipes);
    // ropes: long vertical lines (the fly system's lift lines) from the grid
    const ropeG = new THREE.CylinderGeometry(0.008, 0.008, 1, 4);
    ropeG.translate(0, 0.5, 0);
    const nr = 46;
    const ropes = new THREE.InstancedMesh(ropeG, qzSatin('#3A332A', env, { roughness: 0.9, env: 0.1 }), nr);
    for (let i = 0; i < nr; i++) {
      let x = -T.x + 0.8 + (i / (nr - 1)) * (2 * T.x - 1.6);
      const z = T.z0 + 0.8 + ((i * 0.618) % 1) * (T.z1 - T.z0 - 1.6);
      const d = ROPE_CLEAR.eye.z - z;
      const far = ROPE_CLEAR.eye.z - T.sign.z;
      if (d > 0 && d < ROPE_CLEAR.near && Math.abs((x * far) / d) < ROPE_CLEAR.half) x = (Math.sign(x) || 1) * ((ROPE_CLEAR.half * d) / far);
      ropes.setMatrixAt(i, m4.compose(V3(x, 9.0, z), new THREE.Quaternion(), V3(1, T.top - 9, 1)));
      this.towerRopes.push({ x, z });
    }
    ropes.frustumCulled = false;
    ropes.layers.set(1);
    this.ropeMesh = ropes;
    this.tower.add(ropes);
    // fly galleries (catwalk rails) on both side walls, every 9 m
    for (let y = 14; y < T.top - 8; y += 9) {
      for (const sx of [-1, 1]) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, T.z1 - T.z0 - 0.4), satinDark);
        deck.position.set(sx * (T.x - 0.6), y, (T.z0 + T.z1) / 2);
        deck.layers.set(1);
        this.tower.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, T.z1 - T.z0 - 0.4), chrome);
        rail.position.set(sx * (T.x - 1.2), y + 1.0, (T.z0 + T.z1) / 2);
        rail.layers.set(1);
        this.tower.add(rail);
      }
    }
    // the lanterns on the tower battens: small warm lenses, more and more of them the higher you look
    const lensG = new THREE.CircleGeometry(0.11, 16);
    lensG.rotateX(Math.PI / 2);
    this.towerLens = new THREE.MeshStandardMaterial({ color: 0x050403, emissive: lin(QZ.bulb), emissiveIntensity: 0, roughness: 0.3 });
    const lens = new THREE.InstancedMesh(lensG, this.towerLens, ys.length * 5);
    const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.15, 0.36, 12), satinDark, ys.length * 5);
    k = 0;
    ys.forEach((y, i) => {
      for (let j = 0; j < 5; j++) {
        const x = -T.x + 1.5 + ((j + (i % 3) * 0.33) / 5) * (2 * T.x - 3);
        const z = T.z0 + 1.2 + ((i % 2) * 0.5 / 3) * (T.z1 - T.z0 - 2.2);
        body.setMatrixAt(k, m4.makeTranslation(x, y - 0.2, z));
        lens.setMatrixAt(k, m4.makeTranslation(x, y - 0.385, z));
        this.towerFly.push({ mesh: body, k, row: i, x, y: y - 0.2, z }, { mesh: lens, k, row: i, x, y: y - 0.385, z });
        k++;
      }
    });
    for (const m of [lens, body]) {
      m.frustumCulled = false;
      m.layers.set(1);
      this.tower.add(m);
    }
    // four bulb strings climbing the tower walls (they chase upward)
    const B = this.bulbs;
    for (const [x, z, nx, nz] of [
      [-T.x + 0.05, -2.0, 1, 0],
      [T.x - 0.05, -2.0, -1, 0],
      [-5.5, T.z0 + 0.05, 0, 1],
      [5.5, T.z0 + 0.05, 0, 1],
    ] as [number, number, number, number][]) {
      B.line([V3(x, T.y0 + 0.4, z), V3(x, T.top - 6, z)], V3(nx, 0, nz), BULB.tower, 0.55, 0.06);
    }
  }

  /** hang the ON AIR box at this height (house y; its wires still reach the bridge): No. 09's intro opens looking up at it, and at the default height that pan runs too fast */
  hangOnAir(y: number) {
    this.onAirGroup.position.y = y;
    const L0 = 8.4 - STUDIO.slots.signs.onAir.pos.y;
    const L = 8.4 - y;
    for (const w of this.onAirWires) {
      w.scale.y = L / L0;
      w.position.y = L / 2;
    }
  }

  /** show or hide the bridge and what hangs on it (No. 09's final: the crane that climbs past it would see them cross the logo) */
  showBridge(v: boolean) {
    for (const o of this.bridgeParts) o.visible = v;
  }

  private buildHouse(cin: Cinema, env: THREE.Texture, satinDark: THREE.Material, chrome: THREE.Material, words: typeof STUDIO_WORDS, withAudience: boolean) {
    const floorM = qzSatin('#151516', env, { roughness: 0.6, env: 0.25 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), floorM);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, STUDIO.floorY, STUDIO.apronZ + 9);
    this.house.add(floor);
    // cable runs on the floor (a few dark snaking lines toward the cameras)
    const cableM = qzSatin('#060606', env, { roughness: 0.5, env: 0.2 });
    STUDIO.slots.cams.forEach((c, i) => {
      const pts = [c.pos.clone().setY(STUDIO.floorY + 0.015), V3(c.pos.x * 1.3 + 1.2, STUDIO.floorY + 0.015, c.pos.z + 1.5), V3(c.pos.x * 1.6 - 2 + i, STUDIO.floorY + 0.015, 12)];
      const curve = new THREE.CatmullRomCurve3(pts);
      const cab = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.018, 6), cableM);
      this.house.add(cab);
    });
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14, 22), qzSatin('#0C0C0E', env, { roughness: 0.95, env: 0.04 }));
      wall.position.set(sx * 11.5, 6, 9);
      this.house.add(wall);
    }
    // the front-of-house lighting bridge (a truss over the audience's front rows)
    const truss = this.bridge;
    for (const [y, z] of [
      [8.85, 7.45],
      [8.85, 7.75],
      [8.4, 7.45],
      [8.4, 7.75],
    ]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 18, 8), chrome);
      p.rotation.z = Math.PI / 2;
      p.position.set(0, y, z);
      truss.add(p);
    }
    for (let i = 0; i < 36; i++) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 4), chrome);
      d.position.set(-8.75 + i * 0.5, 8.62, 7.6);
      d.rotation.x = i % 2 ? 0.45 : -0.45;
      truss.add(d);
    }
    this.house.add(truss);
    // the TV cameras
    STUDIO.slots.cams.forEach((c, i) => {
      const cam = new TvCam(env, words.camNumbers[i] ?? String(i + 1));
      cam.pose({ pos: c.pos, yaw: c.yaw });
      this.house.add(cam.root);
      this.cams.push(cam);
    });
    // the audience
    if (withAudience) {
      const A = STUDIO.slots.audience;
      this.audience = new Audience({ rows: A.rows, xs: A.xs, env });
      this.house.add(this.audience.group);
    }
  }

  private buildLights(env: THREE.Texture, chrome: THREE.Material) {
    for (const name of LAMP_ORDER) {
      const def = LAMPS[name];
      const spot = new THREE.SpotLight(def.color, 0, 0, def.outer, 1 - def.inner / def.outer, 0);
      spot.position.copy(def.pos);
      spot.target.position.copy(def.target);
      this.stage.add(spot, spot.target);
      this.lamps.set(name, { L: { pos: def.pos.clone(), target: def.target.clone(), color: def.color.clone(), power: 0, outer: def.outer, inner: def.inner }, spot, def });
    }
    this.hemi = new THREE.HemisphereLight(lin('#FFE2C0'), lin('#0A1414'), 0.0);
    this.stage.add(this.hemi);
    this.workLight = new THREE.HemisphereLight(lin('#DDE2E8'), lin('#202020'), 0.0);
    this.stage.add(this.workLight);
    // the visible lanterns: Fresnel bodies with yokes, glowing lenses (one material per bank), haze beams
    const rig = lanternRig();
    const bodyG = new THREE.CylinderGeometry(0.17, 0.2, 0.46, 16);
    bodyG.rotateX(Math.PI / 2);
    const yokeG = new THREE.TorusGeometry(0.24, 0.018, 6, 16, Math.PI);
    const lensG = new THREE.CircleGeometry(0.15, 20);
    const bodyM = qzSatin('#18181A', env, { roughness: 0.6, env: 0.3 });
    const pipeM = chrome;
    const banks = new Set(rig.map((r) => r.bank));
    for (const b of banks) this.lensMats.set(b, new THREE.MeshStandardMaterial({ color: 0x080604, emissive: LAMPS[b].color.clone(), emissiveIntensity: 0, roughness: 0.2, envMap: env, envMapIntensity: 0.6 }));
    rig.forEach((r, i) => {
      const g = new THREE.Group();
      g.position.copy(r.pos);
      g.lookAt(r.aim);
      const body = new THREE.Mesh(bodyG, bodyM);
      g.add(body);
      const lens = new THREE.Mesh(lensG, this.lensMats.get(r.bank)!);
      lens.position.z = 0.235;
      g.add(lens);
      const yoke = new THREE.Mesh(yokeG, pipeM);
      yoke.rotation.set(0, Math.PI / 2, Math.PI / 2);
      g.add(yoke);
      (r.bank === 'fohL' || r.bank === 'fohR' ? this.house : this.stage).add(g);
      if (r.bank === 'fohL' || r.bank === 'fohR') this.bridgeParts.push(g);
      const L: { bank: LampName; pos: THREE.Vector3; aim: THREE.Vector3; beam?: QBeam; lens: number } = { bank: r.bank, pos: r.pos, aim: r.aim, lens: i };
      if (r.beam) {
        const beam = new QBeam(26, r.bank === 'fohL' || r.bank === 'fohR' ? 0.11 : 0.16);
        this.group.add(beam.mesh);
        L.beam = beam;
      }
      this.lanterns.push(L);
    });
    // the battens the lanterns hang from
    for (const [y, z] of [
      [9.8, 2.4],
      [10.0, -0.6],
      [9.3, 3.4],
      [9.75, -5.6],
    ]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 15, 8), pipeM);
      p.rotation.z = Math.PI / 2;
      p.position.set(0, y, z);
      this.stage.add(p);
    }
  }

  // ================================================================ pose
  update(cin: Cinema, s: StudioState) {
    const t = s.t;
    const rise = s.rise ?? 0;
    RIG.qTime.value = t;
    RIG.qDeckY.value = rise;
    HALL.uTime.value = t;
    this.stage.position.y = rise;
    this.stage.updateMatrixWorld(true);
    const beat = s.beat ?? (t * 176.5) / 60;
    const kick = s.kick ?? 0;
    const lt = s.lights ?? {};
    const lev: Record<LampName, number> = {
      fohL: lt.foh ?? 1,
      fohR: (lt.foh ?? 1) * (lt.fohR ?? 1),
      down: lt.down ?? 1,
      mid: lt.mid ?? 1,
      up: lt.up ?? 1,
      back: lt.back ?? 1,
      follow: lt.follow ?? 0,
      exhibit: lt.exhibit ?? 0,
      spill: lt.spill ?? 1,
      special: s.special ? 1 : 0,
    };
    const haze = s.haze ?? 1;

    // ---- lamps (stage-local definitions -> world: they ride with the set)
    const lampsOut: QLamp[] = [];
    for (const name of LAMP_ORDER) {
      const e = this.lamps.get(name)!;
      const d = e.def;
      e.L.pos.copy(d.pos);
      e.L.target.copy(d.target);
      e.L.outer = d.outer;
      e.L.inner = d.inner;
      e.L.color.copy(d.color);
      e.L.power = d.power * lev[name];
      if (name === 'follow' && s.follow) {
        e.L.target.set(s.follow.target.x, s.follow.target.y, s.follow.target.z);
        const dist = e.L.pos.distanceTo(e.L.target);
        e.L.outer = Math.atan((s.follow.radius ?? 0.9) / dist);
        e.L.inner = e.L.outer * 0.75;
      }
      if (name === 'spill') {
        // the logo's bulbs light the stage warm: follows how lit the logo is
        const lg = s.logo;
        const lvl = lg?.words ? Math.max(...lg.words) : (lg?.lit ?? 1);
        e.L.power *= (s.bulbs ?? 1) * (0.3 + 0.7 * lvl);
      }
      if (name === 'special' && s.special) {
        e.L.pos.set(s.special.pos.x, s.special.pos.y, s.special.pos.z);
        e.L.target.set(s.special.target.x, s.special.target.y, s.special.target.z);
        e.L.color.set(s.special.color ?? '#ffffff');
        e.L.power = s.special.power ?? 2;
        e.L.outer = s.special.angle ?? 0.4;
        e.L.inner = e.L.outer * 0.5;
      }
      // world space (rise)
      e.L.pos.y += rise;
      e.L.target.y += rise;
      e.spot.position.copy(e.L.pos).y -= rise;
      e.spot.target.position.copy(e.L.target).y -= rise;
      e.spot.color.copy(e.L.color);
      e.spot.intensity = e.L.power;
      e.spot.angle = e.L.outer;
      e.spot.penumbra = 1 - e.L.inner / e.L.outer;
      e.spot.visible = e.L.power > 0.001;
      lampsOut.push(e.L);
    }
    setRig(lampsOut);
    // the split-flap boards' rig (flapboard HALL): the same lamps, scaled to its units
    const hallLamps: Lamp[] = ['fohL', 'fohR', 'up', 'down', 'mid', 'back', 'follow', 'exhibit'].map((n) => {
      const L = this.lamps.get(n as LampName)!.L;
      return { pos: L.pos, target: L.target, color: L.color, power: L.power * 0.32, outer: L.outer, inner: L.inner, range: 999 };
    });
    setLamps(hallLamps);
    HALL.uHood.value.set(0.55, 0.42, 0.28).multiplyScalar(s.board?.hood ?? 1);
    HALL.uCher.value.set(1.0, 0.62, 0.22);
    HALL.uFlashCol.value.set(1.6, 1.2, 0.7);
    HALL.uRimCol.value.set(0.05, 0.04, 0.03);
    HALL.uKeyCol.value.set(0.0, 0.0, 0.0);
    HALL.uAmb.value.set(0.004, 0.0038, 0.0035);
    HALL.uFogCol.value.set(0.006, 0.005, 0.004);
    HALL.uFogD.value = 0.012;
    HALL.uInkLum.value = 0.12;
    const work = lt.work ?? 0;
    this.workLight.intensity = 1.2 * work;
    this.hemi.intensity = 0.05;
    RIG.qAmb.value.set(0.002, 0.0022, 0.0028).addScalar(0.05 * work);
    RIG.qFogC.value.set(0.008, 0.0065, 0.005).multiplyScalar(0.5 + 0.5 * haze);
    RIG.qFogD.value = 0.012 + 0.01 * haze;
    cin.scene.fog = this.fog;
    this.fog.color.setRGB(RIG.qFogC.value.x, RIG.qFogC.value.y, RIG.qFogC.value.z);
    this.fog.density = RIG.qFogD.value;

    // ---- lanterns: lenses and haze beams
    for (const [b, m] of this.lensMats) m.emissiveIntensity = 14 * Math.min(1.5, lev[b]);
    for (const ln of this.lanterns) {
      if (!ln.beam) continue;
      const def = LAMPS[ln.bank];
      const pos = ln.pos.clone();
      pos.y += rise;
      const aim = ln.aim.clone();
      aim.y += rise;
      const L: QLamp = { pos, target: aim, color: def.color, power: def.power * lev[ln.bank], outer: 0.16, inner: 0.08 };
      ln.beam.pose(L, 0.016 * haze, rise, STUDIO.slots.door.pos.z + ((s.door ?? 0) > 0.01 ? -40 : 0));
    }

    // ---- bulbs
    const BU = this.bulbs.uniforms;
    const master = s.bulbs ?? 1;
    const chase = s.chase ?? 0.85;
    const lg = s.logo ?? {};
    const wordsLv = this.wordLevels(lg);
    const logoB = lg.bulbs ?? Math.max(...wordsLv);
    const setG = (g: number, level: number, ch = chase, spd = 1, fl = 0) => {
      BU.uLev.value[g] = level * master;
      BU.uChs.value[g] = ch;
      BU.uSpd.value[g] = spd;
      BU.uFlr.value[g] = fl;
    };
    for (let g = 0; g < NBG; g++) setG(g, 1);
    setG(BULB.portal, 1);
    setG(BULB.prosc, 1, chase, -1);
    setG(BULB.logoRing, logoB, chase, 1, (lg.flare ?? 0) * 1.5);
    for (let w = 0; w < 5; w++) setG(BULB.word0 + w, wordsLv[w], 0, 1, (lg.flare ?? 0) * 1.0);
    setG(BULB.burst, logoB, 1, 0.5, (lg.flare ?? 0) * 2);
    const sg = s.signs ?? {};
    const yes = sg.yes ?? 1;
    setG(BULB.yes, yes, 0, 1, (sg.yesFlare ?? 0) * 1.2);
    setG(BULB.yesFrame, yes, chase, 1.5, (sg.yesFlare ?? 0) * 2.5);
    setG(BULB.board, s.board?.lit ?? 1, chase, -1, (s.board?.ding ?? 0) * 2);
    setG(BULB.scrim, s.singers?.lit ?? 1, chase, 1);
    setG(BULB.riser, 1, chase, 1);
    setG(BULB.ding, 0.12 * (s.board?.lit ?? 1) + 1.3 * (s.board?.ding ?? 0), 0, 1, 1.2 * (s.board?.ding ?? 0));
    setG(BULB.tower, s.tower ?? 0.5, 1, -1.5);
    BU.uPhase.value = beat * (s.chaseSpeed ?? 2);
    BU.uKick.value = kick;
    BU.uTimeB.value = t;
    BU.uGain.value = 1 + 0.15 * kick;

    // ---- the logo's letters
    const flare = lg.flare ?? 0;
    for (const L of this.letters) {
      let v = wordsLv[L.word];
      if (lg.letters !== undefined) v = clamp01(lg.letters - L.idx);
      L.face.emissiveIntensity = (0.02 + 0.22 * v) * master + 0.5 * flare * v;
      L.face.emissive.copy(lin(QZ.bulb)).lerp(new THREE.Color(1, 1, 1), flare * 0.7);
    }
    // ---- signs
    const yf = sg.yesFlare ?? 0;
    for (const f of this.yesLetters) {
      f.emissiveIntensity = 0.02 + 0.25 * yes + 0.9 * yf;
      f.emissive.copy(lin(QZ.goldHot)).lerp(new THREE.Color(1, 1, 1), Math.min(1, yf));
    }
    const box = (k: string, v: number, gain = 3.2) => {
      const b = this.signs.get(k);
      if (b) b.face.emissiveIntensity = gain * v;
    };
    box('applause', sg.applause ?? 0);
    box('oooh', sg.oooh ?? 0);
    box('onAir', sg.onAir ?? 1, 5);
    this.ceilingSign.face.emissiveIntensity = 2.4 * (sg.ceiling ?? 0.35);

    // ---- curtain
    const cu = this.tinsel.mat.uniforms;
    cu.uOpen.value = s.curtain ?? 0;
    cu.uOpenV.value = s.curtainV ?? 0;
    cu.uT.value = t;
    cu.uLevel.value = s.curtainLevel ?? 1;
    const fl = this.lamps.get('follow')!.L;
    cu.uSpot.value = fl.power > 0 && Math.abs(fl.target.z - (STUDIO.slots.curtain.z + rise * 0)) < 0.8 ? fl.power * 0.12 : 0;
    cu.uSpotP.value.copy(fl.target);
    this.tinsel.mesh.visible = (s.curtain ?? 0) < 0.999;

    // ---- the tote board
    this.board.update(t, s.board);

    // ---- the scrim singers (sway on the beat, snap, punch)
    const sgs = s.singers ?? {};
    this.scrim.mat.uniforms.uBack.value = sgs.lit ?? 1;
    this.scrim.mat.uniforms.uT.value = t;
    const sw = sgs.sway ?? 1;
    const punch = sgs.punch ?? 0;
    for (let i = 0; i < 3; i++) {
      const ph = beat * Math.PI + i * 0.25;
      const sway = Math.sin(ph * 0.5 + i * 0.7) * 0.05 * sw;
      const snap = (sgs.snap ?? 0.6) * Math.pow(Math.max(0, Math.cos(ph)), 6);
      // the punch: a staggered thrust (middle singer first), a hip pop, a little overshoot
      const p = clamp01(punch * 1.2 - [0.08, 0, 0.14][i]);
      const pp = p + 0.08 * Math.sin(p * Math.PI);
      const hipPop = [0.05, -0.04, 0.06][i] * p;
      const arm = lerp(0.08 + snap * 0.2, 1, pp);
      const rest = lerp(0.08 + snap * 0.2, 0.06, p);
      if (i === 1) this.scrim.pose(i, sway * (1 - p) + hipPop, rest, arm, snap * (1 - p));
      else this.scrim.pose(i, sway * (1 - p) + hipPop, arm, rest, snap * (1 - p));
    }

    // ---- the plinth
    const pl = s.plinth ?? {};
    const pr = clamp01(pl.rise ?? 0);
    const lid = smooth(pr * 7);
    this.trapDoors.forEach((d, i) => (d.position.x = (i === 0 ? -1 : 1) * lid * 1.35));
    const topY = lerp(-0.86, STUDIO.plinthTopY, smooth(pr));
    this.plinthCol.position.y = topY;
    this.plinthCol.visible = pr > 0.001;
    const tt = this.plinthCol.getObjectByName('turntable')!;
    tt.rotation.y = pl.turn ?? 0;
    const dome = clamp01(pl.dome ?? 1);
    this.dome.position.y = (1 - smooth(dome)) * 1.6;
    this.dome.visible = dome > 0.001;
    this.plinthGlow.emissiveIntensity = 6 * (pl.glow ?? 0.4);

    // ---- the back door
    const door = clamp01(s.door ?? 0);
    if (this.doorSlats) {
      const DR = STUDIO.slots.door;
      const n = this.doorSlats.count;
      const sh = DR.h / n;
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        let y = (i + 0.5) * sh + door * (DR.h + 0.2);
        const hidden = y > DR.h + 0.1;
        if (hidden) y = DR.h + 0.3;
        m4.compose(V3(0, y, DR.pos.z), new THREE.Quaternion(), hidden ? V3(0, 0, 0) : V3(1, 1, 1));
        this.doorSlats.setMatrixAt(i, m4);
      }
      this.doorSlats.instanceMatrix.needsUpdate = true;
    }
    this.outside.visible = door > 0.001;
    for (const w of this.wings) w.visible = door > 0.001;
    this.velour.visible = door < 0.001;

    // ---- the tower: battens and lanterns below the rising set fly out ahead of it (they stack up just above
    //      the set's own rig, like flown pieces), and the lift lines hang down only to the top of the set
    this.towerLens.emissiveIntensity = 10 * (s.tower ?? 0.5);
    if (rise !== this.towerClear) {
      this.towerClear = rise;
      const clearY = rise + 10.4;
      const m4 = new THREE.Matrix4();
      const touched = new Set<THREE.InstancedMesh>();
      for (const f of this.towerFly) {
        const base = this.towerRows[f.row];
        const y = Math.max(base, clearY + f.row * 0.34) + (f.y - base);
        f.mesh.setMatrixAt(f.k, m4.makeTranslation(f.x, y, f.z));
        touched.add(f.mesh);
      }
      for (const m of touched) m.instanceMatrix.needsUpdate = true;
      const y0 = Math.max(9.0, rise + 8.6);
      const top = STUDIO.slots.tower.top;
      this.towerRopes.forEach((r, i) => this.ropeMesh.setMatrixAt(i, m4.compose(V3(r.x, y0, r.z), new THREE.Quaternion(), V3(1, top - y0, 1))));
      this.ropeMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- the house: cameras and audience
    STUDIO.slots.cams.forEach((c, i) => {
      const p = s.cams?.[i] ?? {};
      this.cams[i].pose({ pos: c.pos, yaw: c.yaw, ...p });
    });
    if (this.audience) {
      const au = s.audience ?? {};
      const stageLv = (lev.fohL + lev.down + lev.mid + lev.up) / 4;
      this.audience.update(t, { ...au, stage: V3(0, 2.2 + rise, -1.0), stageCol: lin('#FFC890').multiplyScalar(0.6 + 1.2 * stageLv) });
    }

    // ---- the deck
    const dk = s.deck ?? {};
    this.deck.mat.uniforms.uRefl.value = dk.reflect ?? 1;
    this.deck.mat.uniforms.uBlur.value = dk.blur ?? 1;
  }

  private fog = new THREE.FogExp2(0x000000, 0.02);

  private wordLevels(lg: StudioState['logo'] = {}) {
    const out = [0, 0, 0, 0, 0];
    for (let w = 0; w < 5; w++) out[w] = lg.words?.[w] ?? lg.lit ?? 1;
    if (lg.letters !== undefined) {
      // spelling: a word's bulbs light as its first letter does
      let idx = 0;
      logoWords(SHARED.show).forEach((wd, w) => {
        out[w] = clamp01(lg.letters! - idx);
        idx += wd.length;
      });
    }
    return out;
  }

  // ================================================================ anchors
  /** world point for HUD callouts (call after update) */
  anchor(name: string): THREE.Vector3 {
    const st = (p: THREE.Vector3) => this.stage.localToWorld(p.clone());
    const S = STUDIO.slots;
    if (name === 'logo') return this.logoGroup.localToWorld(V3(0, 0, 0.3));
    if (name.startsWith('word')) return this.logoGroup.localToWorld(this.wordAnchors[Number(name.slice(4))]?.clone() ?? V3(0, 0, 0));
    if (name === 'yes') return this.signs.get('yes')!.group.localToWorld(V3(0, 0, 0.2));
    if (name === 'applause' || name === 'oooh' || name === 'onAir') return this.signs.get(name)!.group.localToWorld(V3(0, 0, 0.05));
    if (name === 'ceiling') return this.ceilingSign.group.localToWorld(V3(0, 0, 0.05));
    if (name === 'board') return this.boardGroup.localToWorld(V3(0, 0, 0.05));
    if (name.startsWith('row')) return this.boardGroup.localToWorld(this.board.rowLocal(Number(name.slice(3))));
    if (name.startsWith('lamp')) return this.boardGroup.localToWorld(this.board.lampLocal(Number(name.slice(4))));
    if (name === 'would') return this.boardGroup.localToWorld(this.board.panelLocal());
    if (name === 'ding') return this.boardGroup.localToWorld(V3(0, TOTE.h / 2 + 0.25, -0.1));
    if (name === 'dingL') return this.boardGroup.localToWorld(this.board.dingLocal(-1));
    if (name === 'dingR') return this.boardGroup.localToWorld(this.board.dingLocal(1));
    if (name === 'bell') return this.boardGroup.localToWorld(this.board.dingLocal(0));
    if (name === 'plinthTop') return this.plinthTop.localToWorld(V3(0, 0, 0));
    if (name === 'plinth') return st(S.plinth);
    if (name === 'curtain') return st(V3(0, 2.0, S.curtain.z));
    if (name === 'scrim') return this.scrimGroup.localToWorld(V3(0, S.scrim.h / 2, 0));
    if (name === 'lectern') return st(S.lectern);
    if (name === 'podium') return st(S.podium);
    if (name === 'mark') return st(S.mark);
    if (name === 'floor') return st(S.floor.pos);
    if (name === 'door') return st(V3(0, S.door.h / 2, S.door.pos.z));
    if (name.startsWith('cam')) return this.cams[Number(name.slice(3))]?.lensWorld() ?? V3(0, 0, 0);
    return st(V3(0, 0, 0));
  }
}

// ---------------------------------------------------------------- helpers
/** the clock's beat (continuous) and kick pulse at t, for update() */
export function studioBeat(clock: Clock, t: number) {
  return { beat: clock.map.timeToBeat(t), kick: clock.audio.kickP(t) };
}

/** shoot a named framing (landscape/portrait aware); returns the focus distance used */
export function studioCam(cin: Cinema, name: CamName, o: { rise?: number; dolly?: number; lift?: number; fov?: number; aperture?: number; focus?: number; shake?: THREE.Vector3 } = {}) {
  const c = STUDIO.cams[name][cin.portrait ? 'p' : 'l'];
  const pos = c.pos.clone();
  const tgt = c.tgt.clone();
  if (o.dolly) pos.addScaledVector(tgt.clone().sub(pos).normalize(), o.dolly);
  if (o.lift) pos.y += o.lift;
  if (o.rise) {
    pos.y += o.rise;
    tgt.y += o.rise;
  }
  if (o.shake) pos.add(o.shake);
  const focus = o.focus ?? pos.distanceTo(tgt);
  cin.shot(pos, tgt, { fov: o.fov ?? c.fov, aperture: o.aperture ?? 0.012, focus });
  return focus;
}

/** the film's grade: warm showbiz highlights, turquoise-black shadows, bulbs that bloom */
export function gradeStudio(cin: Cinema, o: { exposure?: number; bloom?: number; warmth?: number } = {}) {
  const g = cin.grade;
  g.exposure = o.exposure ?? 1.0;
  g.bloom = o.bloom ?? 0.24;
  g.bloomRadius = 0.8;
  g.halation = 0.18;
  g.vignette = 0.42;
  g.aberration = 0.5;
  g.grain = 0.055;
  const w = o.warmth ?? 1;
  g.lift = [0.0, 0.0015, 0.0025];
  g.gamma = [1, 1, 1];
  g.gain = [1 + 0.04 * w, 1, 1 - 0.05 * w];
  g.saturation = 1.06;
  g.contrast = 1.12;
}
