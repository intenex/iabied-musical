import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01, hit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { HUD } from '../../../hud.ts';
import { Gacha, Capsule } from '../../../heroes/ic-gacha.ts';
import { studioEnv } from '../../../heroes/ic-studio.ts';
import { Chili } from '../../../heroes/ic-props.ts';
import { PeacockFeather } from '../../../heroes/ic-peacock.ts';
import { Plates } from '../../../kit/plates.ts';
import { Stork, FrontDoor, makeBundle } from './v2-stork.ts';
import { ModelStork } from './v2-models.ts';
import { PillPack } from '../../../heroes/ic-props.ts';
import { ConeFigurine, applyIcEnv, FIG } from '../../../heroes/ic-musicbox.ts';
import { ShelfTag, swing, tagReady } from '../../../heroes/ic-tag.ts';
import { IC } from '../palette.ts';
import { Showroom, Rig } from './v2-set.ts';
import { TonguePrize } from './v2-tongue.ts';
import { PrizeRow, PacketRain, slotTop, slotYaw, type Slot } from './v2-prizes.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { slate, chip, tagLine, ledger } from './v2-hud.ts';
import { SHARED, V2, PROPS } from '../copy.ts';
import { layFilmLook } from '../look.ts';

/**
 * VERSE 2 · 47.54–70.35 · "Evolution's capsule machine" (builder C).
 * Storyboard: docs/storyboard-05.md (VERSE 2). Book: Ch. 4 (Trapaucius's
 * "sole target", tastebuds hooked to reward, sucralose, capsaicin, the
 * peacock, Klurl's contraception). Words: copy.ts V2 / PROPS. Times: v2-time.ts.
 *
 * The showroom: EVOLUTION's capsule machine in a pink spot; in front of it an
 * arc of pedestals (v2-prizes.ts), one per prize, under a chrome rail where
 * each prize's shelf tag (TRAINED FOR → GOT) swings in and hangs.
 *
 * Shots (each cuts CUT_LEAD before its line's first word unless noted):
 *   A  47.54–51.40  the machine in the dark; its lights snap on with "Evolution"; the crank
 *                   turns on "job", the capsules churn; the needle swings to ONE JOB on
 *                   "genes"; push in to the dial         "Evolution had one job: just pass the genes along"
 *   B  51.40–53.88  the first pedestal: a capsule drops onto it on "Gave" and pops on
 *                   "tastebuds": a tongue springs up; on "wanting" light runs down its wires
 *                   and the WANT sign lights; THE MACHINERY tag swings onto the rail
 *                                                        "Gave us tastebuds, gave us wanting,"
 *   C  53.88–55.14  the dial and the chute: on "went" the needle swings, on "wrong" it pins in
 *                   OFF TARGET and capsules spit out at the lens; WENT WRONG chip
 *                                                        "and it all went wrong"
 *   D  55.14–57.50  packets rain onto the sugar pedestal; the hero packet stands up on
 *                   "sugar"; its 0 kcal badge pings on "zero"; the tag swings in
 *                                                        "Fake sugar, zero calories,"
 *   E  57.50–59.16  a glossy chili drops onto its pedestal on "peppers"; on "burn" it flares
 *                   (ember veins, heat haze, wisps); the tag swings in   "peppers made to burn"
 *   F  59.16–63.12  the jungle, staged and rendered natively (show/numbers/jungle.hpp) and shown here as plates: the
 *                   peacock struts, and from the front his fan fills the frame on "tail … big"; F2 a tiger asleep in the
 *                   leaves, its napkin on, wakes on "tiger"; F3 it rises behind the fan and on "turn" two paws shut it
 *                                                        "Peacock with a tail so big the tiger gets a turn"
 *   G  63.12–66.42  the stork (the real model, v2-models.ts) flies in with its bundle on "babies"
 *                                                        "Trained us all for babies, so we"
 *   H  66.42–69.28  the door: NO DELIVERIES and the pill pack; the stork shrugs on "skip" and
 *                   flies off; the tag's GOT fills       "Found a way to have the fun and skip the babies,"
 *   I  69.28–70.35  pull back over the prize row: every tag on the rail; the cone figurine
 *                   winks on "see?"                      "see?"
 *
 * The polish pass (mv-05, 2026-10-23): each shot holds or makes one slow eased move; no constant handheld
 * wobble, no haywire roll, no kicks. The fast joins are cuts on words: A to the dial on "genes", D from the
 * flat lay to the 3/4 on "zero", F from the side to the front on "tail"; I is a short slow pull back (it was a fast one).
 */

// ---------------------------------------------------------------- tweakables
/** the chute's flap in shot C: how far it opens and how long before the first spat capsule it starts */
const FLAP_OPEN = 1.15;
const FLAP_LEAD = 0.14;
/** the chili shot's warm rim light's power */
const CHILI_RIM = 3;
/** the verse's opening line is off screen this long after shot B's cut (a hard limit: see the lyric look) */
const LINE_CLEAR = 0.05;
/** C/D: the WENT WRONG chip (sweep 10 round 9, the critic's blocker B2: it came up on "wrong" and was cut nine frames
 *  later, unreadable). It fades in over `fadeIn` from "all" (shot C's first word), stays across the cut into D's packet
 *  flat lay and fades out over `fadeOut`, ending just before the cut on "zero". `&wrongchip=0` shows the before. */
const WRONG_CHIP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wrongchip') === '0' ? null : { fadeIn: 0.25, fadeOut: 0.25 };
/** C (9:16): the WENT WRONG chip's height (share of the frame). At 0.42 it lay over the dial's left half; sweep 10 round 8
 *  lifts it above the EVOLUTION marquee, on the globe's foot. `&wrongp=0` shows 0.42. */
const WRONG_Y_P = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wrongp') === '0' ? 0.42 : 0.2;
/** B (16:9): the aim's height at the shot's first frame (m above the tongue's slot; it settles to 0.08 by "tastebuds").
 *  At 0.14 the camera tilted down through the first half second and the WANT sign stood behind the outgoing line
 *  ("...pass the genes along", 51.42-51.6). Sweep 10 round 8; `&baim=0` shows the old 0.14. 9:16 keeps 0.14. */
const B_AIM_L = typeof location !== 'undefined' && new URLSearchParams(location.search).get('baim') === '0' ? 0.14 : 0.095;
/** a shot cuts this long before its line's first word */
const CUT_LEAD = 0.1;
/** A: after the cut to the dial on "genes", the camera creeps this fraction of the way toward it */
const A_DIAL_CREEP = 0.06;
/** shot A's dial close-up in 16:9 (sweep 10 round 8): the camera stands `back` m farther off and aims `drop` m under
 *  the dial's centre, so the whole dial (its legend, its helix, its bezel) sits above the read-along row and the row
 *  lies on the machine's plain mint body. 9:16 is not touched (its row is far under the dial). `&diallegend=0` shows
 *  the old framing (and the old dial face, `DIAL_LEGEND` in heroes/ic-gacha.ts). */
const A_DIAL_ROOM = { back: 0.065, drop: 0.027 };
const DIAL_ROOM_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('diallegend') !== '0';
/** I: the pull back over the prize row starts this far along its old path (0 = close, 1 = the full wide) */
const I_FROM = 0.7;
// shot I's HUD (EVOLUTION'S PRIZES chip; in 9:16 also the five-row ledger): in from the shot's first frame with a short
// fade, so the ledger stands about a second before the cut at 70.35, not 0.6 s (critic10 row 1, sweep 10 round 10).
// `&ihud=0` shows main's (in 0.15 s after the cut, a 0.3 s fade).
const I_HUD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ihud') === '0' ? { lead: 0.15, fade: 0.3 } : { lead: 0, fade: 0.12 };
/**
 * SHOT I'S LIGHT COMES UP (sweep 10 round 6, second builder; `&cutease=0` on the studio URL shows the before).
 * The diagram shot is one second of a near-black showroom between the pink door and the cream kitchen, so the cut out
 * of it at 70.35 was the film's biggest brightness jump outside the choruses. Now the room's own glow behind the
 * machine (the halo card on the back of the void) swells and warms while the camera pulls back, with a little
 * exposure, and it is still rising at the cut; the kitchen's first second takes it from there (`P1_SETTLE` in pre.ts,
 * the same flag). The glow is a soft round pool: no edge, nothing new in the room.
 *   from, past   it rises from this fraction of the shot to this long (s) past its end (so it never settles)
 *   halo         x the glow's brightness at the cut
 *   grow         x its size at the cut (the card is 9 x 7 m)
 *   color        its colour at the cut (from the showroom's pink toward the kitchen's cream)
 *   exposure     x the shot's exposure at the cut (16:9), exposureP (9:16: more of the tall frame is dark floor)
 * Look-dev: `&cutease=halo:6,grow:2,exp:1.15,expP:1.4,color:FFA8A0,from:0.6,fromP:0.5,dur:0.9` (from, fromP and dur are the
 * kitchen's). Tried and dropped: a cyc wash on the sweep's curve (a flat pink wall in 16:9, a hard wedge in 9:16) and the
 * glow at x 6 or more (its core goes flat and the pool gets an edge: a pink planet in 9:16).
 */
const CUT_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('cutease');
const I_RISE = { on: CUT_Q !== '0', from: 0.2, past: 0.12, halo: 3.4, grow: 3.6, color: '#FFA8A0', exposure: 1.15, exposureP: 1.5 };
/** SHOT I OPENS PART WAY UP (sweep 10 round 8; `&istep=0` shows the before). The cut in from the bright pink stork door
 *  (69.30) dropped the frame by about 100 of 255. Shot I now starts with I_RISE already `floor` of the way up (the
 *  glow's light and colour, the exposure, and in 16:9 its size) and rises from there to where it ended before, so the cut in is smaller and the cut out
 *  is unchanged. Look-dev: `&istep=0.6`. */
const ISTEP_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('istep');
/** 9:16 opens further up (`floorP`; sweep 10 round 9): its cut in was still the harder of the two (-92 of 255 against
 *  16:9's -76; at 0.85 it is -85, frame means 144 -> 59 of 255, the rise still ends where it did). `&istepp=0` shows the before (9:16 opens at `floor` too); look-dev `&istepp=0.8`. */
const ISTEPP_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('istepp');
const I_STEP_FLOOR = ISTEP_Q === '0' ? 0 : ISTEP_Q && ISTEP_Q !== '1' ? Number(ISTEP_Q) : 0.55;
const I_STEP = { floor: I_STEP_FLOOR, floorP: ISTEP_Q === '0' || ISTEPP_Q === '0' ? I_STEP_FLOOR : ISTEPP_Q && ISTEPP_Q !== '1' ? Number(ISTEPP_Q) : 0.85 };
/** the halo card at rest (v2-set.ts) */
const HALO_REST = { color: '#FF7FB8', w: 9, h: 7 };
if (CUT_Q && CUT_Q !== '0' && CUT_Q !== '1')
  for (const kv of CUT_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'halo') I_RISE.halo = Number(v);
    else if (k === 'grow') I_RISE.grow = Number(v);
    else if (k === 'exp') I_RISE.exposure = Number(v);
    else if (k === 'expP') I_RISE.exposureP = Number(v);
    else if (k === 'color') I_RISE.color = '#' + v;
  }
/** shot C starts this long before "all" */
const C_LEAD = 0.08;
/** shot I starts this long before "see?" */
const I_LEAD = 0.3;
/** the crank: turns on "job" over CRANK_DUR (s), CRANK_TURNS turns */
const CRANK_DUR = 0.55;
const CRANK_TURNS = 1;
/** the needle swings to ON TARGET from "genes" over NEEDLE_DUR */
const NEEDLE_DUR = 0.45;
/** shot A opens dark (rims only); the key, the pink spot and the bulbs snap on this long before "Evolution" */
const LIGHTS_LEAD = 0.06;
/** the prize capsule starts falling this long before "Gave"; pops this long before "tastebuds" */
const DROP_LEAD = 0.02;
const POP_LEAD = 0.03;
/** light pulses leave the tongue this long before "wanting"; the sign lights PULSE_RUN later */
const PULSE_LEAD = 0.12;
const PULSE_RUN = 0.42;
/** shot C: the spit starts this long after "wrong"; how many capsules; the haywire ramp from "all" */
const SPIT_LAG = -0.1;
const SPIT_N = 26;
/** shot C: the spit's forward speed (× the hero's ~3 m/s): the capsules hop out of the chute and drop to the floor
 *  short of the lens (at 1 they flew into it, a blur over the cut to the packets, review-c) */
const SPIT_REACH = 0.35;
/** ... in 9:16, whose low lens sees more floor: at 0.35 two capsules rolled up to the lens under the lyric (55.0-55.1) */
const SPIT_REACH_P = 0.25;
const HAYWIRE_RAMP = 0.6;
/** shot D: the first loose packet lands this long after the cut (the rest follow, all down before the hero); the hero
 *  packet lands on top of them on "sugar" */
const RAIN_LAG = 0.1;
const HERO_LEAD = 0.05;
/** ... and springs upright this long before "zero" */
const UP_LEAD = 0.0;
/** shot D's flat lay, 16:9: the view slides this far (m, toward the lens's foot) so the packet pile sits in the upper
 *  two thirds and the read-along's row stays off the packets' printing (55.2-56.1) */
const FLATLAY_SHIFT_L = 0.13;
/** shot D's flat lay, 16:9: the lens's height over the pedestal (m; 0.78 before the shift, a touch wider now) */
const FLATLAY_HIGH_L = 1.0;
/** the packets' scale on the pedestal (1 = real size) */
const PACKET_SCALE = 3.1;
/** shot E: the chili lands this long after "peppers"; its scale; the flare ramps from "burn" over FLARE_UP */
const CHILI_LAG = 0.12;
const CHILI_SCALE = 1.7;
const FLARE_UP = 0.18;
/**
 * Shots F, F2 and F3 (the jungle) are pictures: show/numbers/jungle.hpp has the playing, the lens and the light, and
 * `bash show/numbers/plates.sh ice-cream wide|tall 59.16 63.13` renders them (no words in them: one set for every language).
 * The labels hang here. at: what a label points to (fractions of the frame, from the shot's start to its end); off: where
 * its words stand from there (px at 1080).
 */
const JUNGLE = new Plates('ice-cream');
const PREY = { wide: { at: [[0.665, 0.47], [0.735, 0.47]], off: [-300, -165] }, tall: { at: [[0.62, 0.52], [0.68, 0.53]], off: [-190, -400] } };
const TAIL = { wide: { at: [[0.27, 0.22], [0.275, 0.24]], off: [-170, -70] }, tall: { at: [[0.42, 0.315], [0.42, 0.325]], off: [-60, -170] } };
/** ITS TAIL comes in this long after "tail" */
const TAIL_LAG = 0.12;
/** shot F2 (the tiger wakes) cuts in this long before "tiger"; F3 (the fan is shut) this long before "turn": jungle.hpp has the same two */
const EYES_CUT = 0.2;
const POUNCE_CUT = 0.28;
/** shots G–H: where the door set stands (world); the stork arrives at the door this long after "babies" */
const DOOR_AT = new THREE.Vector3(30, 0, 0);
const ARRIVE_LAG = 0.35;
/** the stork's size (1 = the sculpt's ~0.7 m from bill to tail) */
const STORK_SCALE = 1.0;
/** the real stork model: its size (1 = 1.0 m bill to tail), its wing-beat speed (1 = the clip's own), and how far it turns toward us on the shrug */
const STORK_MODEL_SCALE = 1.0;
const STORK_FLAP_RATE = 1.0;
const STORK_GLANCE = 0.45;
/** the pill pack's size by the door (1 = real, 10 cm) and the tag's size: big enough to read on a phone */
const PILL_SCALE = 3.6;
const PILL_TAG_SCALE = 0.62;
/** the stork shrugs on "skip" (over SHRUG_DUR), turns and flies off from "babies" (the second one) */
const SHRUG_DUR = 0.5;
/** the pill tag's GOT row fills on "skip" over FILL_DUR */
const FILL_DUR = 0.45;
/** shot I: the cone figurine's wink-glint lands on "see?" */
const WINK_LAG = 0.04;
/** the pink spot's haze cone and the backdrop glow behind the machine */
const BEAM_AMT = 0.05;
const HALO_AMT = 0.16;
/** base grade */
const GRADE = { exposure: 1.0, bloom: 0.07, bloomRadius: 0.5, halation: 0.03, vignette: 0.42, aberration: 0.22, grain: 0.045, contrast: 1.16, saturation: 1.08, lift: [0, 0, 0] as [number, number, number] };

// ---------------------------------------------------------------- world
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'F2' | 'F3' | 'G' | 'H' | 'I';
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'F2', 'F3', 'G', 'H', 'I'];
interface World {
  env: THREE.Texture;
  room: Showroom;
  rig: Rig;
  gacha: Gacha;
  cap: Capsule;
  tongue: TonguePrize;
  row: PrizeRow;
  packets: PacketRain;
  chili: Chili;
  showroom: THREE.Group;
  doorSet: THREE.Group;
  door: FrontDoor;
  stork: Stork;
  mstork: ModelStork;
  pill: PillPack;
  pillTag: ShelfTag;
  rowFeather: PeacockFeather;
  rowPill: PillPack;
  cone: ConeFigurine;
  glint: THREE.Mesh;
}
let W: World;
let T: V2Times;

function starts(): Record<Shot, number> {
  return {
    A: T.t0,
    B: T.gave - CUT_LEAD,
    C: T.all - C_LEAD,
    D: T.fake - CUT_LEAD,
    E: T.peppers - CUT_LEAD,
    F: T.peacock - CUT_LEAD,
    F2: T.tiger - EYES_CUT,
    F3: T.turn - POUNCE_CUT,
    G: T.trained - CUT_LEAD,
    H: T.found - CUT_LEAD,
    I: T.see - I_LEAD,
  };
}
function shotAt(t: number): Shot {
  const s = starts();
  let cur: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) cur = k;
  return cur;
}
/** the jungle's three shots are plates */
const inJungle = (s: Shot) => s === 'F' || s === 'F2' || s === 'F3';
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function fovFor(ctx: SectionCtx, fov: number, keep = 0.72) {
  if (!ctx.cin.portrait) return fov;
  const h = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (16 / 9) * keep);
  return (2 * Math.atan(Math.tan(h / 2) / (9 / 16)) * 180) / Math.PI;
}
/** a point in a slot's local frame (x right, y up from the pedestal top, z outward toward the audience) */
function local(s: Slot, x: number, y: number, z: number) {
  const a = slotYaw(s);
  return slotTop(s).add(V3(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)));
}

// ---------------------------------------------------------------- choreography
function crankTurns(t: number) {
  const u = seg(t, T.job - 0.04, T.job - 0.04 + CRANK_DUR);
  let k = easeInOutCubic(u) * CRANK_TURNS;
  if (u >= 1) k += 0.03 * Math.exp(-(t - T.job - CRANK_DUR) / 0.08) * Math.sin((t - T.job - CRANK_DUR) * 40);
  // haywire: the crank spins on its own
  // haywire: the crank spins on its own (only while the machine goes wrong, shot C; it rests after)
  if (t > T.all) k += Math.pow(Math.min(t, T.fake - CUT_LEAD) - T.all, 1.6) * 2.2;
  return k;
}
const easeOutBackish = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2));
function needle(t: number) {
  const on = easeOutBackish(seg(t, T.genes - 0.05, T.genes - 0.05 + NEEDLE_DUR)) * 0.38;
  const off = smooth(seg(t, T.went, T.wrong + 0.05));
  return lerp(on, 1.02, off);
}

const CAP_R = 0.05;
const FIG_TOP = 0.7;
/** the prize capsule drops into frame from this height above its pedestal */
const DROP_H = 0.42;
/** the prize capsule: falls onto the tongue pedestal (spinning), bounces twice, settles upright, pops */
function capsulePose(t: number): { pos: THREE.Vector3; rot: THREE.Euler; vis: boolean } {
  const s0 = T.gave - DROP_LEAD;
  const rest = local('tongue', 0.02, CAP_R, 0.05);
  if (t < s0) return { pos: rest.clone().add(V3(0, DROP_H, 0)), rot: new THREE.Euler(), vis: false };
  const a = t - s0;
  const fall = Math.sqrt((2 * DROP_H) / 9.8);
  let y: number;
  if (a < fall) y = DROP_H - 4.9 * a * a;
  else {
    const b = a - fall;
    const v0 = 9.8 * fall * 0.35;
    const t1 = (2 * v0) / 9.8;
    if (b < t1) y = v0 * b - 4.9 * b * b;
    else {
      const c = b - t1;
      const v1 = v0 * 0.35;
      const t2 = (2 * v1) / 9.8;
      y = c < t2 ? v1 * c - 4.9 * c * c : 0;
    }
  }
  const land = Math.max(0, a - fall);
  const spin = a < fall ? (fall - a) * 9 : 0.5 * Math.exp(-land * 7) * Math.sin(land * 26);
  return { pos: rest.clone().add(V3(0, Math.max(0, y), 0)), rot: new THREE.Euler(spin * 0.8, slotYaw('tongue') + spin * 0.6, spin * 0.4, 'YXZ'), vis: true };
}
/** the chili's drop onto its pedestal (lands at T.peppers + CHILI_LAG) */
function chiliDrop(t: number) {
  const land = T.peppers + CHILI_LAG;
  const fall = Math.max(0, land - t);
  const b = Math.max(0, t - land);
  const y = 4.9 * fall * fall + 0.03 * Math.exp(-b * 9) * Math.abs(Math.sin(b * 22));
  return { y, spin: fall * 5 + 0.15 * Math.exp(-b * 6) * Math.sin(b * 20), vis: t > land - 0.5 };
}

/** shots G–H: the stork flies in with its bundle, reads the sign, shrugs on "skip", flies off */
/**
 * The stork's flight as data (a drop-in point: a real model can replace v2-stork.ts's Stork and
 * read the same numbers). pos (door-set space), yaw (PI + 0.3 = heading right toward the door),
 * flap phase, amp, spread, shrug (0..1 on "skip"), pitch, scale.
 */
export function storkPose(t: number) {
  const arrive = T.babies + ARRIVE_LAG;
  const hoverAt = new THREE.Vector3(-0.38, 1.14, 0.5);
  const k = smooth(seg(t, shotStart('G') - 0.3, arrive));
  const from = new THREE.Vector3(-3.6, 1.7, 1.0);
  let pos = from.clone().lerp(hoverAt, 1 - Math.pow(1 - k, 2));
  let yaw = Math.PI + 0.3;
  const off = smooth(seg(t, T.babies2 - 0.05, T.babies2 + 0.95));
  if (off > 0) {
    yaw = Math.PI + 0.3 - (Math.PI + 0.1) * smooth(Math.min(1, off * 2.5));
    pos = pos.lerp(new THREE.Vector3(-4.2, 1.6, 1.5), Math.pow(Math.max(0, off - 0.25) / 0.75, 2));
  }
  const hover = k > 0.95 && off <= 0;
  pos.y += hover ? 0.025 * Math.sin(t * 7) : 0;
  const shrug = Math.sin(Math.PI * seg(t, T.skip, T.skip + SHRUG_DUR));
  return { pos, yaw, flap: t * (hover ? 5 : 6.5), amp: hover ? 0.12 : 0.45, spread: 1, shrug, pitch: hover ? -0.05 : 0.05, scale: STORK_SCALE };
}
function poseDoor(t: number) {
  const D = W.door;
  const sp = storkPose(t);
  W.stork.group.visible = false;
  // the real stork: storkPose's path; the shrug is a hovering beat (a bob and a little bow) with a glance at us
  W.mstork.pose({ t, pos: sp.pos, yaw: sp.yaw + STORK_GLANCE * sp.shrug, pitch: sp.pitch - 0.12 * sp.shrug, roll: 0.06 * sp.shrug, clipT: t * STORK_FLAP_RATE, bob: 0.05 * sp.shrug, scale: sp.scale * STORK_MODEL_SCALE });
  W.pill.pose({ popped: 9 });
  // the pill tag hangs beside the door (over the pill pack); GOT fills on "skip"; it drops in on "babies"
  const drop = 1 - Math.pow(1 - seg(t, T.babies - 0.22, T.babies), 2);
  const tagAt = D.hook.clone().add(new THREE.Vector3(0.05, 0.62 + 0.3 * (1 - drop), 0.03)).add(W.doorSet.position);
  W.pillTag.pose({ pos: tagAt, scale: PILL_TAG_SCALE, swing: swing(t, T.babies, { amp: 0.4, freq: 1.2, damp: 0.18 }) * 0.6, fill: smooth(seg(t, T.skip, T.skip + FILL_DUR)), glow: hit(t, T.skip, 0.3), time: t, visible: t > T.babies - 0.25 });
  W.pillTag.group.position.sub(W.doorSet.position);
}
/** shot I's souvenirs on the row (each prize's keepsake on its pedestal) */
function poseRowProps(t: number, s: Shot) {
  const show = s === 'I';
  W.rowFeather.group.visible = show;
  W.rowPill.group.visible = show;
  W.cone.group.visible = show;
  W.glint.visible = show;
  if (!show) return;
  W.rowFeather.pose({ pos: slotTop('feather').add(V3(0, 0.0, 0)), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.12)), curl: 0.1, t, flutter: 0.15 });
  W.rowPill.group.position.copy(slotTop('pill')).add(V3(0, 0.07, 0));
  W.rowPill.group.rotation.set(-0.25, 0, 0);
  W.rowPill.group.scale.setScalar(1.4);
  W.rowPill.pose({ popped: 9 });
  W.cone.group.position.copy(slotTop('cone'));
  W.cone.group.scale.setScalar(0.42);
  W.cone.update({ spin: t * 0.25, t });
  // the wink: a star glint on the top scoop on "see?"
  const g = hit(t, T.see + WINK_LAG, 0.16) * (t >= T.see + WINK_LAG ? 1 : 0);
  const top = slotTop('cone').add(V3(0.04, FIG_TOP * 0.42, 0.06));
  W.glint.position.copy(top);
  W.glint.scale.setScalar(0.12 + 0.1 * g);
  W.glint.lookAt(W.glint.position.clone().add(V3(0, 0, 1)));
  (W.glint.material as THREE.ShaderMaterial).uniforms.uA.value = g;
}

// ---------------------------------------------------------------- cameras
function camera(ctx: SectionCtx, s: Shot, t: number, ft: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = clamp01((t - a) / (b - a));
  let pos = V3(0, 1, 4);
  let tgt = V3(0, 0.7, 0);
  let fov = 32;
  let ap = 0.004;
  let focus: number | undefined;
  let roll = 0;
  switch (s) {
    case 'A': {
      // a low three-quarter dolly in; a cut on "genes" to the dial (the needle swings to ONE JOB), a slow creep
      const cutG = T.genes - CUT_LEAD;
      const e = minJerk(seg(t, a, cutG));
      const f = ft < cutG ? 0 : 1;
      const p0 = P ? V3(1.05, 0.72, 3.1) : V3(1.9, 0.6, 3.6);
      const p1 = P ? V3(0.5, 0.8, 2.1) : V3(0.95, 0.72, 2.3);
      const room = !P && DIAL_ROOM_ON ? A_DIAL_ROOM : { back: 0, drop: 0 };
      const p2 = P ? V3(-0.07, 0.42, 0.92) : V3(-0.02, 0.43, 0.76 + room.back);
      pos = f ? p2.clone().lerp(W.gacha.anchors().dial, A_DIAL_CREEP * minJerk(seg(t, cutG, b))) : p0.clone().lerp(p1, e);
      const g = W.gacha.anchors();
      tgt = V3(0, P ? 0.72 : 0.66, 0).lerp(g.dial.clone().add(V3(P ? 0.0 : 0.05, P ? 0.03 : -room.drop, 0)), f);
      fov = fovFor(ctx, lerp(34, 30, f), 0.62);
      ap = lerp(0.006, 0.004, f);
      focus = pos.distanceTo(f > 0.5 ? g.dial : V3(0, 0.7, 0.2));
      break;
    }
    case 'B': {
      // a long-lens product shot from outside the arc (the machine glowing behind); rack to WANT on "wanting"
      const e = easeInOutCubic(u);
      const rk = easeInOutCubic(seg(t, T.wanting - 0.1, T.wanting + PULSE_RUN + 0.2));
      pos = P ? local('tongue', lerp(0.14, 0.1, e), lerp(0.3, 0.26, e), lerp(1.2, 1.08, e)) : local('tongue', lerp(0.2, 0.14, e), lerp(0.24, 0.2, e), lerp(1.05, 0.94, e));
      const cp = W.tongue.tongueAnchor();
      const sp = W.tongue.signAnchor();
      const land = smooth(seg(t, a, T.tastebuds));
      tgt = local('tongue', -0.03, lerp(P ? 0.14 : B_AIM_L, 0.08, land), 0.04).lerp(cp.clone().lerp(sp, 0.45), rk);
      fov = fovFor(ctx, 15, 0.62);
      ap = 0.006;
      focus = pos.distanceTo(t < T.tastebuds ? capsulePose(t).pos : cp.clone().lerp(sp, rk * 0.92));
      break;
    }
    case 'C': {
      // medium-close and low: the dial (needle slamming into OFF TARGET) and the chute spitting at the lens
      const e = easeInOutCubic(u);
      pos = P ? V3(lerp(0.12, 0.08, e), lerp(0.36, 0.34, e), lerp(1.25, 1.1, e)) : V3(lerp(0.32, 0.26, e), lerp(0.3, 0.28, e), lerp(1.05, 0.95, e));
      tgt = P ? V3(-0.02, 0.35, 0.25) : V3(0.02, 0.35, 0.25);
      fov = fovFor(ctx, 38, 0.7);
      ap = 0.003;
      focus = pos.distanceTo(V3(-0.1, 0.38, 0.26));
      break;
    }
    case 'D': {
      // a top-down flat lay as the packets rain; a cut on "zero" to a high 3/4 as the hero packet springs
      // upright and the tag swings onto the rail behind it (a slow creep in each)
      const e = ft < T.zero - CUT_LEAD ? 0 : 1;
      const top = P ? V3(0.0, 0.95, 0.1) : V3(0.0, FLATLAY_HIGH_L, 0.09 + FLATLAY_SHIFT_L);
      const tq = P ? V3(0.03, 0.22, 1.25) : V3(0.05, 0.2, 0.95);
      const lp = top.clone().lerp(tq, e);
      pos = local('sugar', lp.x, lp.y + 0.03 * (1 - e) * minJerk(seg(t, a, T.zero - CUT_LEAD)), lp.z - 0.05 * e * minJerk(seg(t, T.zero - CUT_LEAD, b)));
      tgt = local('sugar', 0, lerp(0.0, P ? 0.24 : 0.2, e), lerp(P ? 0.0 : FLATLAY_SHIFT_L, -0.06, e));
      fov = fovFor(ctx, lerp(26, 32, e), 0.62);
      ap = lerp(0.003, 0.005, e);
      focus = pos.distanceTo(local('sugar', 0, lerp(0.0, 0.05, e), 0.0));
      roll = lerp(0.12, 0, e);
      break;
    }
    case 'E': {
      // the chili: low from the front right (the darker side of the room behind), a slow push; a heat kick on "burn"
      const e = easeInOutCubic(u);
      pos = P ? local('chili', lerp(0.3, 0.24, e), lerp(0.22, 0.2, e), lerp(0.85, 0.75, e)) : local('chili', lerp(0.4, 0.32, e), lerp(0.18, 0.16, e), lerp(0.68, 0.6, e));
      tgt = local('chili', -0.02, P ? 0.07 : 0.04, 0.0);
      fov = fovFor(ctx, 20, 0.58);
      ap = 0.0045;
      focus = pos.distanceTo(local('chili', 0, 0.03, 0.02));
      break;
    }
    case 'F':
    case 'F2':
    case 'F3': // (a finished picture covers the frame: the lens only has to be somewhere)
      pos = V3(0, 1, 5);
      tgt = V3(0, 1, 0);
      break;
    case 'G': {
      // the stoop, wide: the stork glides in from the left with its bundle and slows into a hover
      const e = easeInOutCubic(u);
      const o = DOOR_AT;
      pos = P ? o.clone().add(V3(lerp(-0.6, -0.35, e), 2.1, lerp(5.0, 4.4, e))) : o.clone().add(V3(lerp(-0.9, -0.5, e), 2.0, lerp(4.2, 3.7, e)));
      tgt = o.clone().add(V3(P ? -0.15 : -0.35, 1.15, 0));
      fov = fovFor(ctx, 34, 0.7);
      ap = 0.012;
      focus = pos.distanceTo(o.clone().add(V3(-0.5, 1.15, 1.0)));
      break;
    }
    case 'H': {
      // closer and right: NO DELIVERIES, the pill pack and its tag readable; the stork reads the sign,
      // shrugs on "skip", turns and flies off
      const e = easeInOutCubic(u);
      const o = DOOR_AT;
      pos = P ? o.clone().add(V3(lerp(0.05, 0.12, e), 1.45, lerp(3.1, 2.9, e))) : o.clone().add(V3(lerp(0.15, 0.25, e), 1.55, lerp(3.1, 2.9, e)));
      tgt = o.clone().add(V3(P ? 0.02 : 0.18, P ? 1.22 : 1.2, 0.2));
      fov = fovFor(ctx, 34, 0.72);
      ap = 0.008;
      focus = pos.distanceTo(o.clone().add(V3(0.3, 1.35, 0.1)));
      break;
    }
    case 'I':
    default: {
      // the payoff: over the row of prizes, every tag on the rail (the diagram); a short slow pull back
      const e = I_FROM + (1 - I_FROM) * minJerk(u);
      pos = P ? V3(lerp(1.2, 2.2, e), lerp(0.75, 1.05, e), lerp(2.2, 3.4, e)) : V3(0.1, lerp(0.85, 1.2, e), lerp(2.3, 4.7, e));
      tgt = P ? V3(lerp(0.9, 0.2, e), lerp(0.62, 0.55, e), 1.0) : V3(0.05, lerp(0.62, 0.6, e), 0.9);
      fov = fovFor(ctx, lerp(32, 37, e), 0.98);
      ap = 0.002;
      focus = pos.distanceTo(V3(0, 0.6, 1.2));
    }
  }
  cin.shot(pos, tgt, { fov, aperture: ap, focus: focus ?? pos.distanceTo(tgt), roll });
}

// ---------------------------------------------------------------- lights
let LIGHTS_ON = 1;
/** a product-shot rig around a slot: a soft key from the front left, a pink top light, mint and pink rims */
function slotRig(s: Slot, sub: SubFrame, k = 1) {
  const c = slotTop(s).add(V3(0, 0.06, 0));
  W.rig.set({
    sub,
    key: { pos: local(s, -0.9, 1.1, 1.0), target: c, color: 0xfff1e6, power: 5.5 * k, angle: 0.32, penumbra: 0.8, soft: 0.12 },
    top: { pos: local(s, 0.05, 2.0, 0.1), target: c, color: new THREE.Color(IC.pink), power: 7 * k, angle: 0.22, penumbra: 0.7 },
    rimA: { pos: local(s, 0.75, 0.35, -0.8), target: c, color: new THREE.Color(IC.mint), power: 7, angle: 0.4, penumbra: 0.6 },
    rimB: { pos: local(s, -0.8, 0.3, -0.6), target: c, color: 0xffc2e0, power: 5, angle: 0.4, penumbra: 0.6 },
    fill: 0.12,
    fillSky: 0xffd6e8,
    fillGround: 0x3a1028,
  });
}
function light(s: Shot, sub: SubFrame) {
  const R = W.rig;
  const pink = new THREE.Color(IC.pink);
  switch (s) {
    case 'A':
    case 'C':
      R.set({
        sub,
        // a big soft key from the front left (the commercial's softbox), a pink top spot, coloured rims
        key: { pos: V3(-2.4, 3.2, 3.2), target: V3(0, 0.55, 0), color: 0xfff3ea, power: 55 * (0.08 + 0.92 * LIGHTS_ON), angle: 0.26, penumbra: 0.85, soft: 0.45 },
        top: { pos: V3(0.0, 4.6, 0.3), target: V3(0, 0, 0.1), color: pink, power: 55 * LIGHTS_ON, angle: 0.2, penumbra: 0.5 },
        rimA: { pos: V3(2.0, 1.9, -2.3), target: V3(0, 0.75, 0), color: new THREE.Color(IC.mint), power: 70, angle: 0.4, penumbra: 0.6 },
        rimB: { pos: V3(-2.3, 2.2, -2.0), target: V3(0, 0.9, 0), color: 0xff9fd0, power: 55, angle: 0.4, penumbra: 0.6 },
        fill: 0.12,
        fillSky: 0xffd6e8,
        fillGround: 0x3a1028,
      });
      break;
    case 'B':
      slotRig('tongue', sub);
      break;
    case 'D':
      slotRig('sugar', sub);
      break;
    case 'E': {
      const c = slotTop('chili').add(V3(0, 0.04, 0));
      R.set({
        sub,
        key: { pos: local('chili', 0.5, 0.9, 0.9), target: c, color: 0xfff0e6, power: 3.5, angle: 0.3, penumbra: 0.8, soft: 0.1 },
        top: { pos: local('chili', 0.0, 1.8, 0.0), target: c, color: new THREE.Color(IC.pink), power: 3, angle: 0.22, penumbra: 0.7 },
        // (the warm rim sat where the pedestal's gloss mirrored it to the lens, at 9 a white patch and an orange halo beside the chili)
        rimA: { pos: local('chili', -1.2, 0.34, -0.3), target: c, color: 0xff7a3c, power: CHILI_RIM, angle: 0.3, penumbra: 0.6 },
        rimB: { pos: local('chili', 0.7, 0.2, -0.5), target: c, color: new THREE.Color(IC.mint), power: 4, angle: 0.4, penumbra: 0.6 },
        fill: 0.06,
        fillSky: 0xffd6e8,
        fillGround: 0x3a1028,
      });
      break;
    }
    case 'G':
    case 'H': {
      const o = DOOR_AT;
      R.set({
        sub,
        // morning sun on the stoop from the left, a pink top light, a mint rim from behind
        key: { pos: o.clone().add(V3(-3.2, 4.2, 3.4)), target: o.clone().add(V3(0.1, 1.15, 0.3)), color: 0xfff1df, power: 120, angle: 0.3, penumbra: 0.85, soft: 0.4 },
        top: { pos: o.clone().add(V3(0.4, 4.0, 1.8)), target: o.clone().add(V3(0, 1.4, 0.3)), color: new THREE.Color(IC.pink), power: 40, angle: 0.35, penumbra: 0.7 },
        rimA: { pos: o.clone().add(V3(2.4, 2.4, -0.6)), target: o.clone().add(V3(-0.4, 1.2, 0.8)), color: new THREE.Color(IC.mint), power: 40, angle: 0.5, penumbra: 0.6 },
        rimB: { pos: o.clone().add(V3(-2.0, 1.0, 2.0)), target: o.clone().add(V3(0, 1, 0)), color: 0xffd6ec, power: 10, angle: 0.6, penumbra: 0.6 },
        fill: 0.08,
        fillSky: 0xffe6f0,
        fillGround: 0x6a3048,
      });
      break;
    }
    default:
      R.set({
        sub,
        key: { pos: V3(-2.6, 3.4, 3.6), target: V3(0, 0.4, 0.5), color: 0xfff3ea, power: 60, angle: 0.5, penumbra: 0.8, soft: 0.4 },
        top: { pos: V3(0.0, 4.6, 0.3), target: V3(0, 0, 0.1), color: pink, power: 45, angle: 0.25, penumbra: 0.5 },
        rimA: { pos: V3(2.0, 1.9, -2.3), target: V3(0, 0.75, 0), color: new THREE.Color(IC.mint), power: 60, angle: 0.5, penumbra: 0.6 },
        fill: 0.18,
        fillSky: 0xffd6e8,
        fillGround: 0x3a1028,
      });
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  samples: (_ctx, t) => (T && inJungle(shotAt(t)) ? 1 : 8),

  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = v2Times(ctx);
    const env = studioEnv(ctx.cin.renderer, 'day');
    const showroom = new THREE.Group();
    ctx.group.add(showroom);
    const room = new Showroom(env, ctx.cin.lensUniforms, { drape: true });
    showroom.add(room.group);
    const rig = new Rig(ctx.cin.renderer);
    ctx.group.add(rig.group);
    const gacha = new Gacha({ env, text: PROPS.gacha, renderer: ctx.cin.renderer });
    showroom.add(gacha.group);
    const row = new PrizeRow(env, { tongue: V2.tags.tongue, sugar: V2.tags.sugar, chili: V2.tags.chili, feather: V2.tags.peacock, pill: V2.tags.pill });
    showroom.add(row.group);
    const cap = new Capsule({ env, top: IC.pink, bottom: IC.cream, radius: CAP_R });
    showroom.add(cap.group);
    const tongue = new TonguePrize({ env, word: V2.want, signAt: new THREE.Vector3(-0.15, 0, -0.1), signYaw: 0.3, signScale: 0.7, tongueScale: 1.15 });
    tongue.group.position.copy(local('tongue', 0.02, 0, 0.05));
    tongue.group.rotation.y = slotYaw('tongue');
    showroom.add(tongue.group);
    const packets = new PacketRain(env, ctx.cin.renderer);
    packets.group.position.copy(local('sugar', 0, 0, 0));
    packets.group.rotation.y = slotYaw('sugar');
    showroom.add(packets.group);
    const chili = new Chili({ env });
    showroom.add(chili.group);
    const tagReadyP = tagReady();
    // the door set (shots G–H): its own warm sweep, the door, the stork, the pill pack and its tag
    const doorSet = new THREE.Group();
    doorSet.position.copy(DOOR_AT);
    ctx.group.add(doorSet);
    const doorRoom = new Showroom(env, ctx.cin.lensUniforms, { floor: '#C9819F', wall: '#B86A8C', wallHi: '#3A1226', mirror: false, halo: '#000000', z0: -1.2, radius: 2 });
    doorRoom.dust.mat.uniforms.uAmt.value = 0.25;
    doorSet.add(doorRoom.group);
    const door = new FrontDoor(env, { sign: V2.door.sign, sub: V2.door.sub, renderer: ctx.cin.renderer });
    doorSet.add(door.group);
    const stork = new Stork(env);
    doorSet.add(stork.group);
    const mstork = new ModelStork(env, makeBundle(env));
    doorSet.add(mstork.group);
    const pill = new PillPack({ env, days: PROPS.pill.days, title: PROPS.pill.title, renderer: ctx.cin.renderer });
    pill.group.position.copy(door.hook).add(new THREE.Vector3(0.08, -0.12, 0.004));
    pill.group.scale.setScalar(PILL_SCALE);
    doorSet.add(pill.group);
    await tagReadyP;
    const pillTag = new ShelfTag({ front: V2.tags.pill, paper: 'mint', hang: 'string', stringLen: 0.3, env, fillRow: 1 });
    doorSet.add(pillTag.group);
    // the row's souvenirs (shot I): a peacock feather in a chrome vase, a little pill pack, the cone figurine
    const rowFeather = new PeacockFeather({ env, length: 0.42, seed: 0.37 });
    showroom.add(rowFeather.group);
    const rowPill = new PillPack({ env, days: PROPS.pill.days, renderer: ctx.cin.renderer });
    showroom.add(rowPill.group);
    const cone = new ConeFigurine();
    applyIcEnv(cone.group, env, 1);
    showroom.add(cone.group);
    const glint = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uA: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uA; varying vec2 vUv; void main(){ vec2 p = (vUv - 0.5) * 2.0; float s = exp(-abs(p.x)*24.0)*exp(-abs(p.y)*2.5) + exp(-abs(p.y)*24.0)*exp(-abs(p.x)*2.5) + exp(-dot(p,p)*14.0); gl_FragColor = vec4(vec3(1.0, 0.95, 0.9) * s * uA * 3.0, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    showroom.add(glint);
    mstork.ready.catch(() => {}); // (a missing model stops its own shots, in prepare, not the whole verse)
    await Promise.all([gacha.ready, tongue.ready, row.ready, packets.ready, chili.ready, door.ready, stork.ready, pill.ready, rowPill.ready, cone.ready]);
    W = { env, room, rig, gacha, cap, tongue, row, packets, chili, showroom, doorSet, door, stork, mstork, pill, pillTag, rowFeather, rowPill, cone, glint };
  },

  prepare({ cin }, t) {
    const s = shotAt(t);
    if (inJungle(s)) return JUNGLE.load(cin, t);
    if (s === 'G' || s === 'H') return W.mstork.ready;
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    if (inJungle(s)) {
      for (const g of [W.showroom, W.doorSet]) g.visible = false;
      camera(ctx, s, t, sub.frameT);
      JUNGLE.show(cin);
      return;
    }
    cin.scene.background = new THREE.Color(0x1a0814);
    Object.assign(cin.grade, GRADE);
    W.room.update(t);
    // the machine
    const hw = smooth(seg(t, T.all, T.all + HAYWIRE_RAMP));
    W.gacha.pose({
      t,
      crank: crankTurns(t),
      churn: smooth(seg(t, T.job, T.job + 0.2)) * (1 - smooth(seg(t, T.job + 1.4, T.job + 2.2))) + hw * (s === 'C' ? 1 : 0),
      haywire: s === 'C' ? hw : 0,
      needle: s === 'C' || s === 'A' ? needle(t) : 0.38,
      lit: s === 'A' ? smooth(seg(t, T.evolution - LIGHTS_LEAD, T.evolution - LIGHTS_LEAD + 0.14)) : 1,
      chase: t * 3.2,
      spitT0: T.wrong + SPIT_LAG,
      spitN: s === 'C' ? SPIT_N : 0,
      spitReach: cin.portrait ? SPIT_REACH_P : SPIT_REACH,
      // (it snapped open in one frame): the flap swings up just ahead of the first capsule
      flap: s === 'C' ? FLAP_OPEN * smooth(seg(t, T.wrong + SPIT_LAG - FLAP_LEAD, T.wrong + SPIT_LAG + 0.02)) : 0,
      dialGlow: smooth(seg(t, T.genes, T.genes + 0.3)),
    });
    // B: the prize capsule and the tongue
    const cp = capsulePose(t);
    // (the capsule and the tongue arrive with shot B: switched on the output frame's time, like the shot)
    const pastB = sub.frameT >= shotStart('B');
    W.cap.group.visible = cp.vis && pastB;
    W.cap.pose({ pos: cp.pos, quat: new THREE.Quaternion().setFromEuler(cp.rot), open: seg(t, T.tastebuds - POP_LEAD, T.tastebuds - POP_LEAD + 0.35) });
    W.tongue.group.visible = pastB;
    W.tongue.pose({
      t,
      rise: seg(t, T.tastebuds - POP_LEAD + 0.02, T.tastebuds - POP_LEAD + 0.6),
      buds: smooth(seg(t, T.tastebuds + 0.15, T.tastebuds + 0.45)) * 0.4 + smooth(seg(t, T.wanting - PULSE_LEAD, T.wanting)) * 0.8,
      pulse: t - (T.wanting - PULSE_LEAD),
      want: smooth(seg(t, T.wanting - PULSE_LEAD + PULSE_RUN, T.wanting - PULSE_LEAD + PULSE_RUN + 0.25)),
      flicker: 0,
    });
    // D: the packets
    const pastD = t >= shotStart('D') - 0.5;
    W.packets.group.visible = pastD;
    W.packets.pose(t, shotStart('D') + RAIN_LAG, T.sugar - HERO_LEAD, T.zero - UP_LEAD, PACKET_SCALE);
    // E: the chili
    const cd = chiliDrop(t);
    W.chili.group.visible = cd.vis && t >= shotStart('E') - 0.2;
    W.chili.group.position.copy(local('chili', -0.1, 0.014 + cd.y, 0.02));
    W.chili.group.rotation.set(0.0, -0.25 + cd.spin, 0.1, 'YXZ');
    W.chili.group.scale.setScalar(CHILI_SCALE);
    W.chili.pose({ t, heat: smooth(seg(t, T.burn - 0.04, T.burn - 0.04 + FLARE_UP)) * (0.85 + 0.15 * Math.sin(t * 17)) });
    // the row and its rail stay out of the machine's own shots (A, C)
    W.row.group.visible = s !== 'A' && s !== 'C';
    // the tags: each swings onto the rail on its word
    W.row.poseTag('tongue', t, T.wanting + PULSE_RUN);
    W.row.poseTag('sugar', t, T.zero);
    W.row.poseTag('chili', t, T.burn);
    W.row.poseTag('feather', t, T.big);
    W.row.poseTag('pill', t, T.babies, { fill: smooth(seg(t, T.skip, T.skip + FILL_DUR)) });
    const inDoor = s === 'G' || s === 'H';
    W.doorSet.visible = inDoor;
    W.showroom.visible = !inDoor;
    if (inDoor) poseDoor(t);
    poseRowProps(t, s);
    const on = s === 'A' ? smooth(seg(t, T.evolution - LIGHTS_LEAD, T.evolution - LIGHTS_LEAD + 0.14)) : 1;
    LIGHTS_ON = on;
    light(s, sub);
    camera(ctx, s, t, sub.frameT);
    // the pink spot's haze cone and the backdrop's glow (the machine's shots)
    const machineShot = s === 'A' || s === 'C';
    W.room.beam.set({ from: V3(0, 4.6, 0.3), to: V3(0, 0, 0.1), radius: 0.95, color: 0xff8fc4, amt: machineShot ? BEAM_AMT * on : 0, time: t });
    (W.room.halo.material as THREE.ShaderMaterial).uniforms.uAmt.value = machineShot ? HALO_AMT : HALO_AMT * 0.6;
    // I: the glow behind the machine swells toward the kitchen's cut (I_RISE)
    const rise0 = I_RISE.on && s === 'I' ? smooth(seg(t, lerp(shotStart('I'), shotEnd('I'), I_RISE.from), shotEnd('I') + I_RISE.past)) : 0;
    // I_STEP lifts the glow's light, colour and the exposure from the shot's first frame; in 9:16 its size keeps the
    // old rise (a larger pool from the start shows its round edge in the tall frame; in 16:9 it reads as a back wall)
    const rise = I_RISE.on && s === 'I' ? lerp(cin.portrait ? I_STEP.floorP : I_STEP.floor, 1, rise0) : 0;
    const riseSize = cin.portrait ? rise0 : rise;
    const haloU = (W.room.halo.material as THREE.ShaderMaterial).uniforms;
    haloU.uAmt.value *= lerp(1, I_RISE.halo, rise);
    (haloU.uCol.value as THREE.Color).set(HALO_REST.color).lerp(new THREE.Color(I_RISE.color), rise);
    W.room.halo.scale.set(HALO_REST.w * lerp(1, I_RISE.grow, riseSize), HALO_REST.h * lerp(1, I_RISE.grow, riseSize), 1);
    if (rise > 0) cin.grade.exposure = GRADE.exposure * lerp(1, cin.portrait ? I_RISE.exposureP : I_RISE.exposure, rise);
    if (s === 'C') cin.grade.flashUnder = 0.12 * hit(t, T.wrong, 0.1);
    if (s === 'E') cin.grade.flashUnder = 0.08 * hit(t, T.burn, 0.12);
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    slate(c, P, SHARED.slate, V2.chapter);
    const top = P ? 150 : 118;
    if (s === 'A') {
      const a = smooth(seg(t, T.evolution + 0.15, T.evolution + 0.45)) * (1 - smooth(seg(t, shotEnd('A') - 0.25, shotEnd('A'))));
      chip(c, 64, top, V2.machine.tag, V2.machine.lines, a, { k: P ? 1.25 : 1.05 });
    }
    if (s === 'B') {
      const pa = cin.project(W.tongue.tongueAnchor());
      const ps = cin.project(W.tongue.signAnchor());
      const a1 = smooth(seg(t, T.tastebuds + 0.25, T.tastebuds + 0.5));
      const a2 = smooth(seg(t, T.wanting + PULSE_RUN - 0.1, T.wanting + PULSE_RUN + 0.2));
      tagLine(c, pa.x, pa.y, pa.x + (P ? 60 : 150), pa.y - (P ? 260 : 190), V2.buds.label, V2.buds.sub, a1, P ? 1.35 : 1.15, HUD.bone, cin.W);
      tagLine(c, ps.x, ps.y, ps.x - (P ? 10 : 40), ps.y - (P ? 200 : 150), V2.wanting.label, V2.wanting.sub, a2, P ? 1.35 : 1.15, '#FFD9A0', cin.W);
    }
    if (s === 'F') {
      const label = (L: typeof PREY, from: number, to: number, a: number, w: { label: string; sub: string }, col: string) => {
        const { at, off } = P ? L.tall : L.wide;
        const u = seg(t, from, to);
        const x = lerp(at[0][0], at[1][0], u) * cin.W;
        const y = lerp(at[0][1], at[1][1], u) * cin.H;
        tagLine(c, x, y, x + off[0], y + off[1], w.label, w.sub, a, P ? 1.35 : 1.15, col, cin.W);
      };
      const cutT = T.tail - CUT_LEAD;
      if (t < cutT) label(PREY, shotStart('F'), cutT, smooth(seg(t, T.peacock + 0.1, T.peacock + 0.3)), V2.prey, HUD.bone);
      else label(TAIL, cutT, shotEnd('F'), smooth(seg(t, T.tail + TAIL_LAG, T.tail + TAIL_LAG + 0.15)), V2.fan, IC.mint);
    }
    if (s === 'I') {
      const a = smooth(seg(t, shotStart('I') + I_HUD.lead, shotStart('I') + I_HUD.lead + I_HUD.fade));
      chip(c, P ? 64 : cin.W / 2, top, V2.rail.title, [V2.rail.sub], a, { k: P ? 1.25 : 1.15, color: IC.mint, align: P ? 'left' : undefined });
      // portrait: the tags are too small to read on a phone, so the ledger repeats them as a list
      if (P) ledger(c, 64, top + 90, V2.ledger, a);
    }
    const wrongUp = WRONG_CHIP ? s === 'C' || (s === 'D' && t < T.zero - CUT_LEAD) : s === 'C';
    if (wrongUp) {
      const a = WRONG_CHIP
        ? smooth(seg(t, T.all, T.all + WRONG_CHIP.fadeIn)) * (1 - smooth(seg(t, T.zero - CUT_LEAD - WRONG_CHIP.fadeOut, T.zero - CUT_LEAD)))
        : smooth(seg(t, T.wrong, T.wrong + 0.18));
      chip(c, P ? 64 : cin.W - 64 - 470, P ? cin.H * WRONG_Y_P : top, V2.wrong.tag, V2.wrong.lines, a, { k: P ? 1.3 : 1.15, color: IC.red });
    }
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    // goneBy: "...pass the genes along" is gone by shot B's cut: its rise put it across the WANT sign's letters (51.4-51.9)
    return { theme: 'night', place: P ? 0.86 : 'low', scale: P ? 0.95 : 1, width: P ? 0.88 : 0.8, goneBy: T ? shotStart('B') + LINE_CLEAR : undefined };
  },
};
export default section;
