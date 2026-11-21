import './people-gen.ts';
import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { House, HOUSE, type HouseState } from '../../../heroes/al-house.ts';
import { AlFire, type FireRegion, type AlFireOpts } from '../../../heroes/al-fire.ts';
import { AlGauge, FACES } from '../../../heroes/al-gauge.ts';
import { AlPerson, AlQuartet, armsAt, type ArmPose, type ArmMix, type IkTargets } from '../../../heroes/al-people.ts';
import { curve, hold, type Key } from '../../../kit/motion.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';
import { AL } from '../palette.ts';
import { AL_FIRE } from '../fire.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { fontsReady } from './e-art.ts';
import { Easel } from './e-easel.ts';
import { FireCurtain } from './e-curtain.ts';
import { CURTAIN } from './e-curtain-art.ts';
import { HouseEmbers } from './e-embers.ts';
import { BurnedScreen } from './e-screen.ts';

/**
 * THE LIVE STAGE for the final and the outro (builder E): one world shared by both sections (built once, kept in
 * ctx.shared.alE, re-parented into whichever section is on screen), so the final → outro seam is one continuous
 * room. A's house (THE TRANQUIL, live colour), B's fire (live HDR) on the tab curtains, the proscenium's inner
 * edges and the booth, B's row of six gauges along the footlights, C's crooner (live) on the apron and the quartet
 * in the stage-right box, my annunciator easel at the proscenium's side, and my painted fire curtain (it drops on
 * "Oh," and carries the outro).
 *
 * Every placement, level and time below is a named constant; every time keys to a sung word (e-time.ts).
 * Words: copy.ts › E_FINAL, E_CURTAIN, E_END (+ SHARED). Edit map: ../EDIT.md › E.
 */

type Arr3 = [number, number, number];
const Y0 = HOUSE.stageY;

// ---------------------------------------------------------------- placements (house metres; +z toward the house)
/** where the crooner stands (on the apron, "in one" in front of the fire-curtain line) */
export const CROONER = { pos: [0.75, Y0, -0.62] as Arr3, yaw: -0.08 };
/**
 * THE ROW: B's six gauges. The five era faces stand low along the footlights on short brass stands (a line of
 * instruments at the stage's lip, below his waist from the stalls); the sixth, his own parlour barometer, stands
 * tall on its own stand at his left hand, where he can turn its ALARM knob.
 */
export const ROW = { z: 0.34, stand: 0.42, height: 0.52, gap: 0.13, /** the five's centre in x */ centreX: -0.55 };
export const PARLOUR = { pos: [0.75 + 0.5, Y0, -0.34] as Arr3, stand: 1.2, yaw: -0.12 };
/** the annunciator easel at the proscenium's side (stage right = the house's left), turned toward the centre */
export const EASEL_AT = { pos: [-3.25, Y0, 0.2] as Arr3, yaw: 0.28 };
/** the quartet in the house-right box: feet on the box floor, facing the stage and the house */
export const QUARTET = { /** offset from A's house.at.boxR (the box floor where a figure's feet go) */ off: [0.1, 0, -0.05] as Arr3, yaw: -1.32, spread: 0.46 };
/** the follow-spot's circle on him (radius m) and its strength (A's follow level; 1 = A's full carbon arc) */
export const SPOT_R = 1.05;
export const SPOT_GAIN = 0.2;
/** the cartouche's own spot (intensity) on "Freon," */
export const CART_SPOT_POWER = 45;
/** how much of the fire's level drives A's three warm proscenium lights (they light the whole room) */
export const FIRE_ROOM = 0.3;
/** the fire curtain's line (z) and its gap under the hem (m): the fire's glow shows through it in the outro */
export const CURTAIN_Z = HOUSE.fireZ;
export const HEM_GAP = 0.05;

// ---------------------------------------------------------------- the fire's arc (levels 0..1.5; keyed to words)
/** the flames' size on the tab curtains and the proscenium (al-fire's scale: bigger tongues read as a blaze) */
export const FLAME_SCALE = 1.0;
/** the sheet fires (al-fire's sheet: one continuous field): how deep the burning band is, how bright, and the char */
export const SHEET = { band: 1.2, intensity: 0.85, scorch: { edge: 0.15, glow: 1.2, spread: 0.1 } };
/** the tab fires' own light (al-fire's lightPower; it lights the easel, the box and the stage's sides) */
export const FIRE_LIGHT = 1.5;
/**
 * (mv7 w11) THE LIVE FIRE's dressing (al-fire's live sheet: soft tongues on a blackbody ramp, the band below the
 * front burning in patches over the char; its look constants are al-fire's LIVE_SHEET / LIVE_SMOKE):
 *   patch      how patchy each sheet's band burns (0 a solid wall of flame, 1 islands over the char): the tabs and
 *              the proscenium show their char between the patches; the floor and the fire behind the screen's hole
 *              stay walls of flame
 *   floor      the floor fire's climbed front (fraction of its h) and its band (×h: deeper than h, so it burns down
 *              to the boards with no foot)
 *   behind     the fire seen through the burned screen's hole: a sheet now (it was a box of instanced tongues that
 *              read as vertical streaks): w, h, its front and band, its tongue scale
 *   drift      the smoke's draught (m over a puff's life, +z toward the house): it rolls out under and over the arch
 */
export const LIVE_FIRE = {
  patch: { tabs: 0.85, pros: 0.85, valance: 0.6, floor: 0.3, behind: 0.25 },
  floor: { front: 0.7, band: 2.0 },
  behind: { w: 3.4, h: 3.0, front: 0.7, band: 1.6, scale: 1.2 },
  drift: { tabs: [0, 0.4, 1.4] as Arr3, valance: [0, 0, 0.8] as Arr3, floor: [0, 0, 1.2] as Arr3 },
  /** the floor fire's smoke as a fraction of al-fire's default (it rises in front of the screen: at full it buried it) */
  smoke: { floor: 0.5 },
};
/**
 * (sweep 10, round 3) THE FIRE'S LOOK in the final (`?alfire=0` = the film before; the tongues themselves are al-fire's
 * LIVE_TONGUES):
 *   floor    the fire along the boards under the screen as ONE tall row of tongues rooted near the floor: `front` how
 *            high its root line stands (fraction of its h), `scale` the tongues' size (× 0.51 m), `band` (× h; small:
 *            nothing burns under the root line)
 *   near     a second, lower row in front of it (`z` m nearer the house than the first, `w`, `h`, `scale`, `gain` its
 *            brightness, `level` × the floor fire's): it parts from the tall row as the camera moves, so the fire has depth
 *   sparks   the sparks' size and brightness over the floor fire and through the screen's hole (× al-fire's embers),
 *            `life` how long each drifts (s)
 */
export const FIRE_LOOK = {
  floor: { front: 0.08, scale: 2.0, band: 0.25 },
  near: { z: 0.9, w: 7.6, h: 0.9, scale: 1.0, front: 0.12, gain: 0.8, level: 0.85 },
  sparks: { size: 3.5, life: 3.2 },
  /** the floor fire's smoke (× al-fire's default; it was LIVE_FIRE.smoke.floor 0.5: lit from below it lay over the screen
   *  and the flames as a brown veil) */
  smoke: 0.22,
  /** how patchy the cloth fires burn under the tongues look (0 = every row alight, 1 = islands; LIVE_FIRE.patch is the
   *  old look's): the tabs and the proscenium's edges, the valance, the fire through the screen's hole */
  patch: { tabs: 0.55, pros: 0.55, valance: 0.4, behind: 0 },
};
/**
 * (sweep 10, round 3) THE FIRE'S LIGHT ON HIM AND THE STAGE (`?alfire=0` = the film before). All steady: none of these
 * flickers (they follow the fire's level keys, which ease, and go down with the fire curtain).
 *   key    a warm soft spot from upstage, the house-left side of him (the burning floor and the tab on that side): it
 *          lights the side of his face, his hat, shoulder and megaphone, and throws his shadow along the boards toward
 *          the footlights. `i` its power, `at` where it stands (house metres from the stage floor's centre line),
 *          `angle`/`penumbra` its cone, `soft` the shadow's edge, `bias` against stripes on the boards
 *   rim    a warm point light low behind him, where the floor fire burns: the edge of his hat, shoulders and sleeves;
 *          `at` is from his feet
 *   floor  the fire's glow on the boards in front of it (a point light just above them): `i`, `reach` (m), `at`
 *   spot   the follow-spot's level under all this (× SPOT_GAIN): his front a stop down, so the fire is the light
 * No face takes a shadow (shadows.ts FACE_SHADOWS).
 */
export const FIRE_KEY = {
  key: { i: 260, color: '#FFB267', at: [-3.9, 2.6, -3.1] as Arr3, angle: 0.42, penumbra: 1, soft: 5, bias: -0.0012 },
  rim: { i: 55, color: '#FF8B3D', at: [0.5, 1.25, -2.3] as Arr3, reach: 7 },
  floor: { i: 20, color: '#FF9A48', at: [0, 0.45, -2.2] as Arr3, reach: 8 },
  spot: 0.62,
};
/**
 * THE FLARE: the bridge hands over a dark house; the follow-spot snaps on him in the dark, and on his first sung
 * word ("I") the fire WHOOMPS up across the stage behind him (out of the film and into the house). Before it the
 * fires smoulder at a low level; they reach their first full level FLARE_T.up s after "I".
 */
export const FLARE_T = { up: 0.55 };
function FLARE(T: ETimes, low: number): Key[] {
  return [
    { t: T.finalStart - 0.2, v: low },
    { t: T.i1 - 0.06, v: low },
  ];
}
/** fire levels: every fire's keys as functions of the word times (each key: [time, level]) */
export const FIRE = {
  /** the tab curtains (bunched open at the sides): ablaze from the start, flaring on "fire" */
  tabs: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up, v: 1.0 },
    { t: T.house, v: 1.2 },
    { t: T.fire, v: 1.5 },
    { t: T.outroStart + 1.6, v: 1.3 },
  ],
  /** how far up the tabs the fire has climbed (0..1) */
  tabsFront: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up, v: 0.62 },
    { t: T.fire, v: 1.0 },
  ],
  /** the valance's swags across the top of the opening: catching, then ablaze on "fire", smouldering behind the
   *  fire curtain's line once it's down */
  valance: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up + 0.2, v: 0.35 },
    { t: T.ten, v: 0.6 },
    { t: T.fire, v: 1.2 },
    { t: T.oh + 0.6, v: 1.1 },
    { t: T.oh + 2.6, v: 0 },
  ],
  /** the stage floor between the screen and the curtain line (seen under the screen; hidden by the fire curtain) */
  floor: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up, v: 0.7 },
    { t: T.fire, v: 1.2 },
  ],
  /** the proscenium's inner edges (just behind the fire-curtain line) */
  pros: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up, v: 0.5 },
    { t: T.ten, v: 0.8 },
    { t: T.fire, v: 1.25 },
    { t: T.outroStart + 1.6, v: 1.1 },
  ],
  prosFront: (T: ETimes): Key[] => [
    ...FLARE(T, 0),
    { t: T.i1 + FLARE_T.up, v: 0.25 },
    { t: T.house, v: 0.6 },
    { t: T.fire + 0.6, v: 1.0 },
  ],
  /** the booth (where the film caught): seen as the long pull back reaches the back of the house */
  booth: (T: ETimes): Key[] => [
    { t: T.finalStart - 0.2, v: 0.55 },
    { t: T.fire, v: 0.9 },
  ],
  /** under the fire curtain's hem in the outro: a low line of fire behind it (its glow and smoke leak under) */
  hem: (T: ETimes): Key[] => [
    { t: T.oh, v: 0 },
    { t: T.oh + 1.3, v: 0.35 },
    { t: T.end, v: 0.3 },
  ],
};

// ---------------------------------------------------------------- the crooner's performance (keyed to words)
/** his arms through the final and the outro: [time, pose] (al-people armsAt: each change arrives AT its key) */
export const ARMS = (T: ETimes): [number, ArmPose | ArmMix][] => [
  [T.finalStart, 'rest'],
  [T.i1 + 0.1, { sing: 0.8, rest: 0.2 }],
  // (mv7) the small wave by his shoulder: 'wave' put his fingers on the barometer's case (collide rows 33, 38, 39)
  [T.alarmin1, 'waveNear'],
  [T.no1, { sing: 0.5, rest: 0.5 }],
  [T.teeny, 'pinch'],
  [T.kills, { sing: 0.7, rest: 0.3 }],
  [T.ten, 'present'],
  [T.between, 'shrug'],
  [T.i2, { sing: 0.8, rest: 0.2 }],
  [T.absurd, 'heart'],
  [T.so, { sing: 0.6, rest: 0.4 }],
  // (mv7) offered forward, not out to his side: 'present' put his left hand 0.46 m out, into the parlour barometer
  // standing at his left (collide/16.md rows 7, 9, 12, 18)
  [T.calmest, 'offer'],
  [T.words - 0.15, 'bow'],
  [T.wordsEnd + 0.4, 'rest'],
  // (mv7 w5) 'wave' and 'present' put his fingers on the barometer at his left (208.1-211.1, 3-7 px; as on
  // "alarmin'" and "calmest"): the small wave and the palm offered forward
  [T.oh, 'waveNear'],
  [T.freon, 'offer'],
  [T.stuff, { sing: 0.7, rest: 0.3 }],
  [T.hole, 'pinch'],
  [T.took, 'shrug'],
  [T.one, 'offer'],
  [T.imagine, 'heart'],
];
/** the knob turn on "make a scene": his left hand reaches the parlour gauge's ALARM knob, turns it down to TEENY */
export const KNOB = {
  /** reach starts this long before "make", the hand lands on the knob at "make" */
  reach: 0.55,
  /** the turn runs from "make" to "scene" (the black hand settles on TEENY on "scene") */
  release: 0.5,
  /** he leans in and over to reach it (rad) */
  lean: 0.28,
  sway: 0.12,
  /** the hand's approach: fingers down along the face (weight), a little in toward it, the pinch this proud of the
   *  face (m) so no finger enters the case */
  fingIn: 0.05,
  proud: 0.06,
  /** how much of the knob's turn the hand follows (1 = all of it) */
  follow: 0.8,
  /** how far straight out from the face the hand is as it arrives and leaves (m) */
  backOff: 0.22,
  /** (mv7) where his elbow points on the reach: forward (along the gauge's face normal), down and out toward the
   *  gauge. The case stands 0.28 m in front of his shoulder at shoulder height, so the arm has to come round its side
   *  under the round dial; with the sung pose's elbow (out and back) the upper arm went through the case
   *  (collide/16.md rows 20, 23, 24, 34) */
  pole: { fwd: 0.65, down: 0.7, out: 0.15 },
};
/** "whisper": how long the megaphone takes to turn round (s): off his lips, out and down in front of him, round, up
 *  and back in (al-people MEGA_PATH; mv7 w7: was 0.45 s at his lips, the cone across his chin) */
export const MEGA_TURN = 0.9;
/** (sweep 9) the megaphone's dip to his chest for the row line (F6a): starts `lead` s before its "I", eases over `ease` s,
 *  back at his lips by "Wouldn't wanna sound absurd"; `level` = its height there (0 hip … 1 lips) */
export const MEGA_ROW = { lead: 0.6, ease: 0.45, level: 0.32 };
/** the bow on "words": how deep (lean, rad) and how long it takes to go down */
export const BOW = { lean: 0.62, down: 0.55, hold: 0.5 };
/** the boater tip on "Imagine that!" and his exit (walking off to the house's right) */
// (mv7 w5) his path off: along +x, easing BACK (upstage) by `back` m over his first `backOver` m, so he passes behind
// the barometer's stand (its cradle, under the case, reaches z -0.36; his right elbow rides 0.3 m downstage of him)
// and his upstage foot stays off the proscenium's gilt sill (z -0.92; at back 0.26 it walked on it, 9:16 219.1).
// r3 walked a straight line 0.12 downstage and went through the barometer's case at 218.6-218.9 (collide row 37);
// a straight line upstage would have met the curtain off at x 6
/** (turn: how long his turn toward the step back takes, s, starting turnLead before his first step; he straightens
 *  over the next `turn`; toHouse: how far his
 *  walk is turned toward the house, rad, so the camera keeps a three-quarter view) */
export const EXIT = { tip: 0.55, walkAfter: 0.55, speed: 1.15, steps: 1.8, setOff: 0.4, back: 0.1, backOver: 0.5, turn: 0.4, turnLead: 0.3, toHouse: 0.2 };
/** the exit path at s metres walked: the offset from where he stood */
export function exitPath(s: number) {
  const u = Math.min(1, Math.max(0, s / EXIT.backOver));
  return { x: s, z: -EXIT.back * u * u * (3 - 2 * u) };
}

export interface EStage {
  T: ETimes;
  root: THREE.Group;
  house: House;
  curtain: FireCurtain;
  easel: Easel;
  crooner: AlPerson;
  quartet: AlQuartet;
  row: Awaited<ReturnType<typeof AlGauge.row>>;
  /** his parlour barometer (the sixth gauge), on its own tall stand */
  parlour: AlGauge;
  fires: { tabL: AlFire; tabR: AlFire; prosL: AlFire; prosR: AlFire; booth: AlFire; hem: AlFire; hemSmoke: AlFire; behind: AlFire; valance: AlFire; floor: AlFire };
  screen: BurnedScreen;
  /** a second spot from the booth for the curtain's cartouche (on "Freon,") */
  spot2: THREE.SpotLight;
  /** the warm slit of light on the apron floor under the hem (outro) */
  hemLight: THREE.PointLight;
  hemStrip: THREE.Mesh;
  embers: HouseEmbers;
  /** where the quartet stand (their feet, in the house-right box) */
  quartetPos: THREE.Vector3;
  /** the crooner's world position (his feet) at t */
  croonerPos(t: number, out?: THREE.Vector3): THREE.Vector3;
  attach(ctx: SectionCtx): void;
  /** pose everything for t; `haze` scales every beam's haze (the section drops it when the camera stands in the
   *  follow-spot's beam, which would fill the frame with milk) */
  update(t: number, frameT: number, o?: { haze?: number; sub?: { k: number; n: number } }): void;
  prepare(t: number): void;
  /** the knob turn's [t0, t1] */
  knob: [number, number];
}

/** the shared stage (built once for both sections) */
export function getStage(ctx: SectionCtx): Promise<EStage> {
  const S = ctx.shared as { alE?: Promise<EStage> };
  S.alE ??= build(ctx);
  return S.alE;
}

async function build(ctx: SectionCtx): Promise<EStage> {
  const cin = ctx.cin;
  const T = eTimes(ctx);
  await fontsReady();
  const root = new THREE.Group();
  root.name = 'alarm-e-stage';
  const house = await House.create(cin);
  root.add(house.group);
  // A's screen stays out of the final (update: screen.visible false): the burned screen (e-screen.ts) hangs in its
  // place, the fire behind showing through its hole
  // ---- the fire curtain (mine: its painting in panels at full resolution; A's slot stays up)
  const curtain = await FireCurtain.create(cin);
  curtain.group.position.set(0, Y0 + HEM_GAP, CURTAIN_Z);
  root.add(curtain.group);
  curtain.drop(T.oh - 0.05, 1.15);
  // the bills: the notice on "banning", the snipe on "one", the end card on the button's last phrase
  curtain.ban.paste(T.banning - 0.12, 0.55);
  curtain.snipe.paste(T.one - 0.05, 0.22);
  curtain.end.paste(END_PASTE.at(T), END_PASTE.dur);
  // ---- B's fire (live)
  const P = HOUSE.pros;
  // smoke rolls out flat under the painted sky (the ceiling, in each fire's local frame: its group sits on the stage)
  const CEIL = HOUSE.walls.ceil - 0.6 - Y0;
  const mk = (region: FireRegion, o: Partial<AlFireOpts> = {}) => AlFire.create(cin, { mode: 'live', region, ceiling: CEIL, ...(AL_FIRE ? { look: 'tongues' as const } : {}), ...o });
  const LF = LIVE_FIRE;
  const FL = FIRE_LOOK;
  const PATCH = AL_FIRE ? FL.patch : LF.patch;
  const tabL = mk({ kind: 'sheet', w: 1.7, h: P.h - 0.3 }, { seed: 3, scale: FLAME_SCALE, band: SHEET.band, intensity: SHEET.intensity, lightPower: FIRE_LIGHT, patch: PATCH.tabs, smokeDrift: LF.drift.tabs });
  const tabR = mk({ kind: 'sheet', w: 1.7, h: P.h - 0.3 }, { seed: 4, scale: FLAME_SCALE, band: SHEET.band, intensity: SHEET.intensity, lightPower: FIRE_LIGHT, patch: PATCH.tabs, smokeDrift: LF.drift.tabs });
  tabL.group.position.set(-P.w / 2 + 1.05, Y0, HOUSE.tabsZ + 0.12);
  tabR.group.position.set(P.w / 2 - 1.05, Y0, HOUSE.tabsZ + 0.12);
  const prosL = mk({ kind: 'sheet', w: 0.7, h: P.h }, { seed: 5, light: false, scale: FLAME_SCALE * 0.8, band: SHEET.band * 0.9, intensity: SHEET.intensity, patch: PATCH.pros, smokeDrift: LF.drift.tabs });
  const prosR = mk({ kind: 'sheet', w: 0.7, h: P.h }, { seed: 6, light: false, scale: FLAME_SCALE * 0.8, band: SHEET.band * 0.9, intensity: SHEET.intensity, patch: PATCH.pros, smokeDrift: LF.drift.tabs });
  // the tab curtains char and glow where the fire has climbed (B's scorch on A's velvet)
  const [tabMeshL, tabMeshR] = house.mounts.tabs;
  if (tabMeshL) tabL.scorch(tabMeshL.material as THREE.MeshStandardMaterial, SHEET.scorch);
  if (tabMeshR) tabR.scorch(tabMeshR.material as THREE.MeshStandardMaterial, SHEET.scorch);
  prosL.group.position.set(-P.w / 2 + 0.25, Y0, CURTAIN_Z - 0.08);
  prosR.group.position.set(P.w / 2 - 0.25, Y0, CURTAIN_Z - 0.08);
  // the valance's swags and the stage floor burn as sheets (one continuous field; a 'line' reads as a picket fence
  // of tongues at this scale): the valance fully engulfed (band 1), the floor fire a low wall of flame
  const valance = mk({ kind: 'sheet', w: P.w - 0.6, h: 1.3 }, { seed: 11, light: false, band: 1.0, intensity: SHEET.intensity, ceiling: HOUSE.walls.ceil - 0.6 - (Y0 + P.h - 1.2), patch: PATCH.valance, smokeDrift: LF.drift.valance });
  valance.group.position.set(0, Y0 + P.h - 1.2, P.z - 0.02);
  const floorFire = AL_FIRE
    ? mk({ kind: 'sheet', w: 8.4, h: 1.7 }, { seed: 12, lightPower: 1.2, scale: FL.floor.scale, band: FL.floor.band, intensity: SHEET.intensity, patch: 0, smokeDrift: LF.drift.floor, sparks: FL.sparks.size, sparkLife: FL.sparks.life })
    : mk({ kind: 'sheet', w: 8.4, h: 1.7 }, { seed: 12, lightPower: 1.2, band: LF.floor.band, intensity: SHEET.intensity, patch: LF.patch.floor, smokeDrift: LF.drift.floor });
  floorFire.group.position.set(0, Y0, HOUSE.screen.z + 1.0);
  // (sweep 10, round 3) a lower row of tongues in front of the tall one: depth in the fire
  const nearFire = AL_FIRE ? mk({ kind: 'sheet', w: FL.near.w, h: FL.near.h }, { seed: 14, light: false, scale: FL.near.scale, band: 0.25, intensity: SHEET.intensity * FL.near.gain, patch: 0, puffs: 0, embers: 0 }) : null;
  if (nearFire) {
    nearFire.group.position.set(0.3, Y0, HOUSE.screen.z + 1.0 + FL.near.z);
    nearFire.level(FIRE.floor(T).map((k) => ({ t: k.t, v: k.v * FL.near.level })));
    nearFire.front([{ t: 0, v: FL.near.front }]);
    nearFire.smoke([{ t: 0, v: 0 }]);
    root.add(nearFire.group);
  }
  const booth = mk({ kind: 'box', w: 2.2, d: 0.6, h: 1.4 }, { seed: 7, lightPower: 2, ceiling: HOUSE.walls.ceil - 0.3 - (HOUSE.booth.y - 0.9) });
  booth.group.position.set(HOUSE.booth.x, HOUSE.booth.y - 0.9, HOUSE.booth.z - 0.5);
  // the burned screen and the fire seen through its hole
  const scr = new BurnedScreen(cin, HOUSE.screen.w, HOUSE.screen.h);
  scr.mesh.position.set(0, HOUSE.screen.cy, HOUSE.screen.z + 0.04);
  root.add(scr.mesh);
  const hole = scr.holeLocal(HOUSE.screen.w, HOUSE.screen.h).add(scr.mesh.position);
  // (between A's black backstage mask, 5 cm behind its screen, and the burned screen in front)
  const bBase = Math.max(HOUSE.screen.cy - HOUSE.screen.h / 2 + 0.15, hole.y - 1.4);
  const behind = mk({ kind: 'sheet', w: LF.behind.w, h: LF.behind.h }, { seed: 10, scale: LF.behind.scale, band: LF.behind.band, patch: PATCH.behind, lightPower: 0.9, ceiling: HOUSE.walls.ceil - 0.6 - bBase, ...(AL_FIRE ? { sparks: FL.sparks.size, sparkLife: FL.sparks.life } : {}) });
  behind.group.position.set(hole.x, bBase, HOUSE.screen.z - 0.03);
  behind.level([...FLARE(T, 0.12), { t: T.i1 + FLARE_T.up, v: 1.0 }]);
  behind.front([{ t: 0, v: LF.behind.front }]);
  root.add(behind.group);
  const hem = mk({ kind: 'line', a: [-P.w / 2 + 0.6, 0, 0], b: [P.w / 2 - 0.6, 0, 0], h: 0.5 }, { seed: 8, light: false });
  hem.group.position.set(0, Y0, CURTAIN_Z - 0.35);
  const hemSmoke = mk({ kind: 'line', a: [-3.5, 0, 0], b: [3.5, 0, 0], h: 0.2 }, { seed: 9, light: false, embers: 0 });
  hemSmoke.group.position.set(0, Y0, CURTAIN_Z + 0.12);
  for (const f of [tabL, tabR, prosL, prosR, booth, hem, hemSmoke, valance, floorFire]) root.add(f.group);
  valance.level(FIRE.valance(T));
  // once it's out, the smoke lingers a while (the outro's top edge smoulders, then clears)
  valance.smoke([
    { t: T.finalStart - 0.2, v: 0.6 },
    { t: T.fire, v: 1 },
    { t: T.oh + 3.0, v: 0.6 },
    { t: T.oh + 7.0, v: 0 },
  ]);
  valance.front([{ t: 0, v: 1 }]);
  floorFire.level(FIRE.floor(T));
  floorFire.front([{ t: 0, v: AL_FIRE ? FL.floor.front : LF.floor.front }]);
  floorFire.smoke(FIRE.floor(T).map((k) => ({ t: k.t - 0.6, v: Math.min(1, k.v * 1.4) * (AL_FIRE ? FL.smoke : LF.smoke.floor) })));
  tabL.level(FIRE.tabs(T));
  tabR.level(FIRE.tabs(T));
  tabL.front(FIRE.tabsFront(T));
  tabR.front(FIRE.tabsFront(T));
  prosL.level(FIRE.pros(T));
  prosR.level(FIRE.pros(T));
  prosL.front(FIRE.prosFront(T));
  prosR.front(FIRE.prosFront(T));
  booth.level(FIRE.booth(T));
  hem.level(FIRE.hem(T));
  hemSmoke.level([{ t: 0, v: 0 }]);
  hemSmoke.smoke([
    { t: T.oh + 1.0, v: 0 },
    { t: T.oh + 1.4, v: 0.55 },
    { t: T.oh + 3.0, v: 0.25 },
    { t: T.end, v: 0.3 },
  ]);
  // ---- B's six gauges along the footlights, on brass stands
  const row = await AlGauge.row(cin, { mode: 'live', height: ROW.height, gap: ROW.gap, faces: ['lead', 'ship', 'dose', 'radio', 'today'] });
  const parlourG = await AlGauge.create(cin, { face: 'parlour', mode: 'live' });
  const rowG = new THREE.Group();
  rowG.add(row.group);
  row.group.position.set(ROW.centreX, ROW.stand, 0);
  rowG.position.set(0, Y0, ROW.z);
  const brass = new THREE.MeshStandardMaterial({ color: AL.brass, metalness: 1, roughness: 0.3, envMap: cin.envMap, envMapIntensity: 0.5 });
  const stand = (parent: THREE.Object3D, x: number, z: number, h: number, cradleW = 0.16) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, h, 12), brass);
    stem.position.set(x, h / 2, z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 20), brass);
    foot.position.set(x, 0.015, z);
    // (mv7 w5) the cradle as deep as a case (0.07-0.08 m), not 0.12
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(cradleW, 0.025, 0.08), brass);
    cradle.position.set(x, h - 0.012, z);
    parent.add(stem, foot, cradle);
  };
  // (mv7 w5) each cradle under the middle of its case's depth (the case's back is at z 0, its face at d): r3 set them
  // 0.06 behind the back, so every case stood in front of its cradle on nothing, and the parlour's stand sat in his
  // way off (218.6)
  const under = (g: AlGauge) => (g.size.d * g.group.scale.x) / 2;
  // ... and its top at the case's real lowest point (the parlour's rounded pendant ends ~1 cm above its nominal
  // bottom: the cradle showed a gap under it, 193.5), measured on the case's meshes in the stand's parent's space
  const seat = (g: AlGauge, parent: THREE.Object3D, nominal: number) => {
    parent.updateMatrixWorld(true);
    const inv = parent.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    g.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || !m.geometry) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv));
    });
    return box.isEmpty() || Math.abs(box.min.y - nominal) > 0.05 ? nominal : box.min.y;
  };
  for (const face of Object.keys(row.x) as (keyof typeof row.x)[]) stand(rowG, ROW.centreX + row.x[face], under(row.gauges[face]!), seat(row.gauges[face]!, rowG, ROW.stand));
  root.add(rowG);
  // his own barometer, tall at his left hand
  const parG = new THREE.Group();
  parG.position.set(...PARLOUR.pos);
  parG.rotation.y = PARLOUR.yaw;
  const ps = ROW.height / parlourG.size.h;
  parlourG.group.scale.setScalar(ps);
  parlourG.group.position.set(0, PARLOUR.stand + ROW.height / 2, 0);
  parG.add(parlourG.group);
  // (the parlour's cradle as wide as the pendant it carries: at 0.16 his shrugging hand brushed its corner at 215.4)
  stand(parG, 0, under(parlourG), seat(parlourG, parG, PARLOUR.stand), 0.11);
  root.add(parG);
  // rest poses: every hand at its polite end until the row settles; the parlour as ch2 left it (red ALARMING)
  for (const g of Object.values(row.gauges)) {
    g.set('red', -1, 0.04).set('black', -1, 0);
  }
  const parlour = parlourG;
  parlour.set('red', -1, 'ALARMING').set('black', -1, 'WORRYING');
  // on "make a scene" he turns ALARM down: the black hand settles on TEENY on "scene"
  const knob: [number, number] = [T.make, T.scene];
  parlour.knob(knob[0], knob[1], 'TEENY');
  parlour.tremble('red', T.finalStart, Infinity, 0.006);
  // the payoff (L5, "I don't wanna be alarmin'"): every red needle to its reading, every black hand to its polite
  // word, one after another along the row; the parlour's red climbs last, to FIRE! on "absurd"
  const order = ['lead', 'ship', 'dose', 'radio', 'today'] as const;
  order.forEach((f, i) => {
    const g = row.gauges[f];
    const t = T.i2 + ROW_SETTLE.lead + i * ROW_SETTLE.step;
    g.ease('red', t, t + 0.7, g.words.reading, { over: 0.05 });
    g.ease('black', t + 0.1, t + 0.8, g.words.polite, { over: 0.04 });
    g.tremble('red', t + 0.8, Infinity, 0.005);
  });
  parlour.ease('red', T.absurd - 0.35, T.absurd + 0.1, 'FIRE!', { over: 0.04 });
  parlour.pin(T.absurd + 0.1, 0.04);
  // ---- the easel
  const easel = await Easel.create(cin);
  easel.group.position.set(...EASEL_AT.pos);
  easel.group.rotation.y = EASEL_AT.yaw;
  easel.flips = [T.teeny - 0.08, T.ten - 0.1, T.calmest - 0.12];
  easel.bulbs = { rows: [T.ten + 0.05, T.ten + 0.05, T.twenty + 0.02], all: T.between };
  root.add(easel.group);
  // ---- C's people (live)
  const crooner = new AlPerson('crooner', { mode: 'live', env: cin.envMap });
  root.add(crooner.group);
  const quartet = new AlQuartet({ mode: 'live', env: cin.envMap });
  root.add(quartet.group);
  await Promise.all([crooner.ready, quartet.ready]);
  crooner.speak(ctx.clock.linesIn('final').filter((l) => l.voice !== 'backing'));
  crooner.speak(ctx.clock.linesIn('outro'));
  quartet.asides(ctx.clock.linesIn('final').filter((l) => l.voice === 'backing'));
  // ---- extra lights: the cartouche spot; the slit of fire-light under the hem
  const spot2 = new THREE.SpotLight(new THREE.Color(AL.beam), 0, 45, 0.08, 0.35, 1.0);
  spot2.position.copy(HOUSE.booth).add(new THREE.Vector3(-1.2, -0.2, -0.3));
  root.add(spot2, spot2.target);
  const hemLight = new THREE.PointLight(new THREE.Color(AL.flame), 0, 3.2, 2);
  hemLight.position.set(0, Y0 + 0.08, CURTAIN_Z + 0.25);
  root.add(hemLight);
  const hemStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(CURTAIN.W - 0.6, HEM_GAP * 1.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(AL.flame), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  hemStrip.position.set(0, Y0 + HEM_GAP * 0.5, CURTAIN_Z + 0.002);
  root.add(hemStrip);
  // ---- (sweep 10, round 3) the fire's light on him and the stage: FIRE_KEY
  const FK = FIRE_KEY;
  const fireKey = new THREE.SpotLight(new THREE.Color(FK.key.color), 0, 14, FK.key.angle, FK.key.penumbra, 2);
  fireKey.position.set(FK.key.at[0], Y0 + FK.key.at[1], FK.key.at[2]);
  fireKey.target.position.set(CROONER.pos[0], Y0 + 1.25, CROONER.pos[2]);
  fireKey.castShadow = true;
  fireKey.shadow.mapSize.set(2048, 2048);
  fireKey.shadow.camera.near = 1.5;
  fireKey.shadow.camera.far = 12;
  fireKey.shadow.bias = FK.key.bias;
  fireKey.shadow.normalBias = 0.02;
  fireKey.shadow.radius = FK.key.soft;
  const fireRim = new THREE.PointLight(new THREE.Color(FK.rim.color), 0, FK.rim.reach, 2);
  fireRim.position.set(CROONER.pos[0] + FK.rim.at[0], Y0 + FK.rim.at[1], CROONER.pos[2] + FK.rim.at[2]);
  const fireFloor = new THREE.PointLight(new THREE.Color(FK.floor.color), 0, FK.floor.reach, 2);
  fireFloor.position.set(FK.floor.at[0], Y0 + FK.floor.at[1], FK.floor.at[2]);
  if (AL_FIRE) {
    root.add(fireKey, fireKey.target, fireRim, fireFloor);
    // the boards take his shadow
    const boards = house.group.getObjectByName('al-house-stage');
    if (boards) boards.receiveShadow = true;
  }
  // ---- embers loosed over the stalls (the wide frames; they bokeh past the lens)
  const embers = new HouseEmbers(cin, { n: EMBERS.n, min: { x: -7, y: Y0, z: CURTAIN_Z }, max: { x: 7, y: 13, z: 24 } });
  root.add(embers.points);

  const quartetPos = house.at.boxR.clone().add(new THREE.Vector3(...QUARTET.off));
  const home = new THREE.Vector3(...CROONER.pos);
  const croonerPos = (t: number, out = new THREE.Vector3()) => {
    out.copy(home);
    const walk0 = T.imagine + EXIT.walkAfter + EXIT.tip;
    if (t > walk0) {
      const tau = t - walk0;
      const p = exitPath(EXIT.speed * (tau < EXIT.setOff ? (tau * tau) / (2 * EXIT.setOff) : tau - EXIT.setOff / 2));
      out.x += p.x;
      out.z += p.z;
    }
    return out;
  };

  const st: EStage = {
    T,
    root,
    house,
    curtain,
    easel,
    crooner,
    quartet,
    row,
    parlour: parlourG,
    fires: { tabL, tabR, prosL, prosR, booth, hem, hemSmoke, behind, valance, floor: floorFire },
    screen: scr,
    spot2,
    hemLight,
    hemStrip,
    embers,
    quartetPos,
    croonerPos,
    knob,
    attach(c) {
      if (root.parent !== c.group) c.group.add(root);
    },
    prepare(t) {
      curtain.cart(cartState(T, t));
    },
    update(t, frameT, o = {}) {
      const flick = (tabL.flicker(t) + prosR.flicker(t)) / 2;
      const fireLv = Math.max(tabL.levelAt(t), prosL.levelAt(t));
      const down = curtain.down(t);
      // the house: dark, the dead beam off, the follow-spot on him, the footlights low, the pit band's lamps
      const spotOn = t > T.finalStart + SPOT_SNAP ? 1 : 0;
      const chest = crooner.anchor('chest');
      const hs: HouseState = {
        house: 0,
        stars: 1,
        beam: 0,
        haze: HAZE(t, T) * (o.haze ?? 1),
        screen: { on: 0, visible: false },
        tabs: 1,
        fireCurtain: 0,
        follow: { level: spotOn * SPOT_GAIN * SPOT_LEVEL(t, T) * (AL_FIRE ? 1 - (1 - FIRE_KEY.spot) * Math.min(1, floorFire.levelAt(t) / 0.7) * (1 - down) : 1), target: chest, radius: SPOT_R },
        foot: FOOT(t, T),
        pit: 0.65,
        exit: 1,
        fire: { level: FIRE_ROOM * fireLv * (1 - 0.75 * down), flicker: flick },
      };
      house.update(t, hs);
      // the fires
      for (const f of [tabL, tabR, prosL, prosR, booth, hem, hemSmoke, behind, valance, floorFire]) f.update(t);
      if (nearFire) nearFire.update(t);
      if (AL_FIRE) {
        // steady: the level keys ease (the whoomph on "I"), and the fire curtain shuts the light off as it lands
        const lit = Math.min(1, floorFire.levelAt(t) / 0.7) * (1 - down);
        fireKey.intensity = FK.key.i * lit;
        fireRim.intensity = FK.rim.i * lit;
        fireFloor.intensity = FK.floor.i * lit;
      }
      scr.update(t, 1 - down);
      // the hem's slit of light (only once the curtain is down)
      const hemGlow = down >= 1 ? Math.min(1, (t - (T.oh + 1.15)) / 0.6) : 0;
      const hf = hem.flicker(t);
      hemLight.intensity = hemGlow * 2.6 * hf;
      (hemStrip.material as THREE.MeshBasicMaterial).color.set(AL.flame).multiplyScalar(hemGlow * 3.2 * hf);
      hemStrip.visible = hemGlow > 0;
      // the curtain
      curtain.update(t);
      // the cartouche spot (opens on "Freon,", irises out after the glide begins)
      const s2 = CART_SPOT(t, T);
      spot2.intensity = s2 * CART_SPOT_POWER;
      const ct = CURTAIN.cartouche;
      curtain.at(ct.x + ct.w / 2, ct.y + ct.h / 2, spot2.target.position);
      spot2.angle = 0.075;
      spot2.penumbra = 0.4;
      embers.update(t, EMBERS.level(t, T) * (1 - down));
      // the row and the easel
      row.update(t);
      parlourG.update(t);
      easel.update(t);
      // the crooner
      poseCrooner(st, t, frameT, o.sub);
      // the quartet: up on each "(no, no)"
      const pop = quartet.popAt(t, [
        [T.no1 - 0.28, T.no1End + 0.1],
        [T.no2 - 0.28, T.no2End + 0.1],
        [T.no3 - 0.28, T.no3End + 0.1],
      ]);
      const qv = t < T.outroStart;
      quartet.update(t, { pos: quartetPos, yaw: QUARTET.yaw, pop, spread: QUARTET.spread, visible: qv, smile: 0.7, sub: o.sub });
    },
  };
  return st;
}

// ---------------------------------------------------------------- light curves
/** the follow-spot snaps on this long after the final's downbeat (the bridge hands over a dark house) */
export const SPOT_SNAP = 0.05;
/** the follow-spot's level: a snap with a carbon-arc flutter, then steady; it stays on him through the outro until
 *  he exits, then dims to a pool on the empty apron */
function SPOT_LEVEL(t: number, T: ETimes) {
  const s = t - (T.finalStart + SPOT_SNAP);
  let v = s < 0 ? 0 : 1 + 0.35 * Math.exp(-s * 9) * Math.sin(s * 70);
  const gone = T.imagine + EXIT.tip + EXIT.walkAfter + 1.4;
  if (t > gone) v *= Math.max(0.25, 1 - (t - gone) / 1.2);
  return v;
}
/** the footlights: low in the final (the fire is the light), up a little for the outro's curtain */
function FOOT(t: number, T: ETimes) {
  // dark until the flare (only the follow-spot), then low; a little lower once the fire curtain is down
  const up = Math.min(1, Math.max(0, (t - T.i1) / FLARE_T.up));
  return t < T.oh ? 0.35 * up : 0.35 - 0.1 * Math.min(1, (t - T.oh) / 1.5);
}
/** the haze in every beam: the smoke thickens as the fire grows */
function HAZE(t: number, T: ETimes) {
  return curve(t, [
    { t: T.finalStart, v: 0.45 },
    { t: T.fire, v: 0.8 },
    { t: T.oh + 1.5, v: 0.55 },
  ]);
}
/** the cartouche spot: up on "Freon,", down as the glide starts */
function CART_SPOT(t: number, T: ETimes) {
  const up = Math.min(1, Math.max(0, (t - (T.freon - 0.1)) / 0.25));
  const down = Math.min(1, Math.max(0, (t - (T.thatEnd + 0.6)) / 0.8));
  return up * (1 - down);
}
/** embers over the stalls: how many, and how many are alive (0..1) through the final */
export const EMBERS = {
  n: 1100,
  level: (t: number, T: ETimes) => curve(t, [
    { t: T.i1, v: 0.0 },
    { t: T.i1 + FLARE_T.up, v: 0.35 },
    { t: T.house, v: 0.5 },
    { t: T.fire, v: 1.0 },
  ]),
};
/** the row's settle: starts this long after L5's "I", one gauge every `step` s */
export const ROW_SETTLE = { lead: 0.15, step: 0.55 };
/** the end card goes up on the button's last phrase (after its break at ≈227.4) */
export const END_PASTE = { at: (T: ETimes) => T.end - 6.0, dur: 0.7 };

/** the cartouche's breath: how fast the curls travel along their stream (loops per second) */
export const CART = { puffSpeed: 0.35 };
/** the cartouche's state at t: the cold breath from "Freon," (stopping once banned), the hole on "hole" (closing
 *  after "banning"), the wink */
export function cartState(T: ETimes, t: number) {
  const sm = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const open = sm(T.hole - 0.25, T.hole + 0.7);
  const close = sm(T.banning + 0.3, T.one + 0.6) * 0.55;
  return {
    hole: open * (1 - close),
    wink: sm(T.that - 0.05, T.that + 0.08) * (1 - sm(T.that + 0.55, T.that + 0.7)),
    puff: t > T.freon ? ((t - T.freon) * CART.puffSpeed) % 1 : 0,
    breath: sm(T.freon - 0.1, T.freon + 0.5) * (1 - sm(T.banning + 0.2, T.banning + 0.9)),
  };
}

// ---------------------------------------------------------------- the crooner
function poseCrooner(st: EStage, t: number, frameT: number, sub?: { k: number; n: number }) {
  const T = st.T;
  const c = st.crooner;
  const pos = st.croonerPos(t);
  const walking = t > T.imagine + EXIT.tip + EXIT.walkAfter;
  // turning to walk off: first toward the step back behind the barometer's stand, then straightening along the
  // curtain (+x), turned 0.2 rad toward the house as before (r3: a straight 0.4 s turn to +x)
  // (mv7 w5: he turns first, EXIT.turnLead before his first step, so the megaphone in his right hand never points
  // across the stand on the way round)
  const wT = t - (T.imagine + EXIT.tip + EXIT.walkAfter) + EXIT.turnLead;
  const sm = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (wT - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const aim = Math.atan2(EXIT.backOver, -EXIT.back) - EXIT.toHouse;
  const along = Math.PI / 2 - EXIT.toHouse;
  const yaw = CROONER.yaw + sm(0, EXIT.turn) * (aim - CROONER.yaw) + sm(EXIT.turn + EXIT.turnLead * 0.6, 2 * EXIT.turn + EXIT.turnLead) * (along - aim);
  // the bow on "words"
  const bd = T.words - 0.1;
  const bowU = t < bd ? 0 : t < bd + BOW.down ? (t - bd) / BOW.down : t < bd + BOW.down + BOW.hold ? 1 : Math.max(0, 1 - (t - bd - BOW.down - BOW.hold) / 0.6);
  const lean = BOW.lean * bowU * bowU * (3 - 2 * bowU);
  // the hat tip on "Imagine that!"
  const ht = T.imagine;
  const hat = t < ht ? 0 : t < ht + EXIT.tip ? (t - ht) / EXIT.tip : Math.max(0, 1 - (t - ht - EXIT.tip) / 0.5);
  // the megaphone: up to his lips while he sings the choruses, the WRONG WAY ROUND on "whisper"; down for the outro
  // (sweep 9) lowered to his chest through "I don't wanna be alarmin'" (MEGA_ROW): in 9:16 F6a he stands behind the row
  // of gauges and the bell at his lips read as a faceless white egg (critic 16 #12)
  const megaRow = hold(t, T.i2 - MEGA_ROW.lead, T.i2 - MEGA_ROW.lead + MEGA_ROW.ease, T.wouldnt2 - MEGA_ROW.ease - 0.1, T.wouldnt2 - 0.1);
  const mega = (t < T.i1 - 0.3 ? 0.2 : t < T.oh - 0.2 ? 0.85 : 0.1) - (0.85 - MEGA_ROW.level) * megaRow;
  // (r2: turned round in one eased spin arriving on "whisper", and turned back the same way after "fire"; r1 ramped it
  // linearly and snapped it back)
  const rev = hold(t, T.whisper - MEGA_TURN, T.whisper, T.fireEnd + 0.2, T.fireEnd + 0.2 + MEGA_TURN, (u) => u);
  // the knob: the left hand onto the parlour gauge's ALARM knob
  const [k0, k1] = st.knob;
  const reachIn = Math.min(1, Math.max(0, (t - (k0 - KNOB.reach)) / KNOB.reach));
  const reachOut = Math.min(1, Math.max(0, (t - (k1 + 0.15)) / KNOB.release));
  const wk = reachIn * (1 - reachOut);
  let ik: IkTargets | undefined;
  let hands: { L?: 'grip' | 'relaxed' } | undefined;
  let handsAmt: { L?: number } | undefined;
  if (wk > 0.001) {
    // the hand grips the knob like a radio's: the palm toward the gauge, the fingers wrapped round the knob from
    // above (running down the face), turning with it; the grip point a little proud of the face
    const grip = st.parlour.knobGrip(t);
    const n = grip.normal.clone().normalize();
    const K = FACES.parlour.knob;
    const centre = st.parlour.group.localToWorld(new THREE.Vector3(K[0], K[1], FACES.parlour.d + 0.016));
    const turn = st.parlour.knobAngle(t) - st.parlour.knobAngle(k0 - 1);
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(n, -n.y).normalize().applyAxisAngle(n, -turn * KNOB.follow);
    const fing = down.clone().addScaledVector(n, -KNOB.fingIn).normalize();
    const palm = n.clone().negate().addScaledVector(fing, n.dot(fing)).normalize();
    // reaching in and letting go, the hand comes and goes straight out from the face (never across the case)
    const away = Math.max(1 - reachIn, reachOut);
    const at = centre.addScaledVector(n, KNOB.proud + KNOB.backOff * away);
    const w = c.wristFor('L', 'grip', at, fing, palm);
    const out = st.parlour.group.getWorldPosition(new THREE.Vector3()).sub(pos).setY(0).normalize();
    const pole = n.clone().setY(0).normalize().multiplyScalar(KNOB.pole.fwd).add(new THREE.Vector3(0, -KNOB.pole.down, 0)).addScaledVector(out, KNOB.pole.out).normalize();
    ik = { L: w, wL: wk * wk * (3 - 2 * wk), fingL: fing, palmL: palm, poleL: pole };
    hands = { L: 'grip' };
    handsAmt = { L: Math.min(1, Math.max(0, (wk - 0.25) / 0.6)) };
  }
  c.update(t, {
    pos,
    yaw,
    frameT,
    sub,
    arms: armsAt(t, ARMS(T)),
    ik,
    hands,
    handsAmt,
    lean: lean + wk * KNOB.lean,
    sway: wk * KNOB.sway,
    look: null,
    smile: 1,
    // (r3: his eyes as everywhere else, heavy-lidded and blinking: al-people › CROONER_EYES; r2 forced them shut)
    hat,
    mega,
    megaRev: rev,
    walk: walking ? (t - (T.imagine + EXIT.tip + EXIT.walkAfter)) * EXIT.steps : undefined,
    stride: EXIT.speed / EXIT.steps,
    walkAmt: walking ? Math.min(1, (t - (T.imagine + EXIT.tip + EXIT.walkAfter)) / EXIT.setOff) : 0,
    visible: pos.x < 9,
  });
  // QA: his fingers pinch the ALARM knob's rim without passing into the barometer's case (kit/contact.ts; a no-op
  // unless ?qacontact=1)
  if (wk > 0.001) {
    const sz = st.parlour.size;
    contactCheck(
      'final: his hand on the ALARM knob',
      t,
      () => c.spheres().map((x) => ({ c: x.c, r: x.r, part: x.name })),
      // the case as two boxes: the round dial and the narrow pendant that carries the knob (one box would claim the
      // empty corners beside the pendant, where his thumb is)
      () => [
        boxOf(st.parlour.group, { x: sz.w * 0.97, y: sz.w * 0.97, z: sz.d }, 'barometer dial', { x: 0, y: FACES.parlour.dial.y, z: sz.d / 2 }),
        boxOf(st.parlour.group, { x: sz.w * 0.34, y: 0.2, z: sz.d }, 'barometer pendant', { x: 0, y: FACES.parlour.knob[1], z: sz.d / 2 }),
      ],
      { tol: 0.002 },
    );
  }
}
