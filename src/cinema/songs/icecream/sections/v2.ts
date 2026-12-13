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
import { Peacock, PeacockFeather, PEACOCK } from '../../../heroes/ic-peacock.ts';
import { Jungle, JUNGLE } from './v2-jungle.ts';
import { TIGER_KEY_LOCAL } from './v2-tiger.ts';
import { Stork, FrontDoor, makeBundle } from './v2-stork.ts';
import { ModelTiger, ModelStork } from './v2-models.ts';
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
 *   F  59.16–63.12  the jungle (v2-jungle.ts): the peacock's fan rises on "tail", full on
 *                   "big"; F2 the real tiger's face and amber eyes in the grass on "tiger"; F3 it
 *                   leaps across the bird on "turn"; feathers (real models: v2-models.ts)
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
 * flat lay to the 3/4 on "zero", F from the side to the front on "tail"; the 9:16 pounce no longer pans with
 * the tiger; I is a short slow pull back (it was a fast one).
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
 * shot F: the train starts rising this long after "Peacock" and is up (fan = LIFT_FAN, the lift done) by the cut on
 * "tail"; then it spreads, full this long after "tail". (The lift used to be squeezed into 0.25 s under heavy blur.)
 */
const FAN_START = 0.15;
const LIFT_FAN = 0.6;
const FAN_FULL = 0.22;
/** the rows' lag in the side shot's rise (Peacock.pose's rowLag): small, so the train rises together (at its default 0.04 the rows
 *  streaked apart and read as ghost copies), and the average row's share of it, which fan's inverse ease skips over */
const LIFT_LAG = 0.012;
const LIFT_ROW = 3 * LIFT_LAG;
/** the sub-frames while the train swings (the section's usual 8 draws a long fast feather as separate copies) */
const LIFT_SAMPLES = 24;
/** the inverse of a smoothstep: x with x²(3 - 2x) = y */
const invSmooth = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp01(y)) / 3);
/** the tiger's eyes open this long after "tiger"; the pounce starts this long before "turn" and lasts LEAP_DUR */
const EYES_LAG = 0.0;
/** the pounce: it leaves the grass this long before "turn" and crosses the clearing in LEAP_DUR (0.2: its jaws reach
 *  the bird on "turn"; see GRAB) */
const LEAP_LEAD = 0.2;
const LEAP_DUR = 0.65;
/** the pounce path (world, metres): from the grass bank on the right, across in front of the bird, out left */
const LEAP_FROM = new THREE.Vector3(3.4, 0, 0.2);
const LEAP_TO = new THREE.Vector3(-3.4, 0, 0.5);
/** the leap's arc height (m) and the tiger's body-centre height while running (m) */
const LEAP_ARC = 0.45;
const RUN_Y = 0.62;
/** the run cycle's speed during the pounce (1 = the clip's own 0.53 s stride) */
const RUN_RATE = 1.6;
/** F2: the real tiger crouches with its face at JUNGLE.EYES; RUN_POSE_T picks the frame of the run loop it holds,
 *  and it sinks CROUCH_SINK (m) so its body is in the grass and only the face shows */
const RUN_POSE_T = 0.12;
const CROUCH_SINK = 0.0;
/** F2: the cat's nose-up tilt (negative = nose up), so its face looks straight down the lens rather than at the ground */
const INSERT_PITCH = -0.42;
/** F2: the amber irises (v2-jungle.ts) sit in the real model's eye sockets: half the spacing, forward and up offsets (m) */
const EYE_SET = { half: 0.07, fwd: 0.042, up: 0.0, size: 0.8 };
/** use the downloaded model's face for the F2 insert (false = the sculpted, fur-shelled hero face in v2-tiger.ts;
 *  sweep 7: the model's low-poly head and flat eyes read as a placeholder at this size) */
const MODEL_FACE = false;
/** F2: the soft lit backdrop behind the tiger's head (sweep 10 round 3, second pass: the head hung on pure black): a
 *  glow in the film's butter and mint (low light through the grass) behind the crown (`at`: its centre, fractions of the frame from the top left), falling
 *  through `mid` to a deep plum at the frame's edges and under the read-along; the card stands `behind` metres past
 *  the eyes. `&f2back=0` shows the black. */
const F2_BACKDROP = { at: [0.5, 0.34] as [number, number], glow: '#D2E4B0', mid: '#4F7F63', edge: '#0E1F18', midAt: 0.45, reach: 0.78, behind: 0.3 };
const F2_BACK_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('f2back') !== '0';
let f2Card: THREE.Mesh | null = null;
/** the backdrop card: a soft radial glow, unlit, set square to the lens far behind the head (the renderer clears to a
 *  plain colour, so a gradient has to be a card) */
function f2Backdrop(parent: THREE.Object3D, pos: THREE.Vector3, tgt: THREE.Vector3, fovDeg: number, aspect: number, on: boolean) {
  if (!f2Card) {
    const B = F2_BACKDROP;
    f2Card = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uGlow: { value: new THREE.Color(B.glow) }, uMid: { value: new THREE.Color(B.mid) }, uEdge: { value: new THREE.Color(B.edge) }, uAspect: { value: 1 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; uniform vec3 uGlow, uMid, uEdge; uniform float uAspect;
          void main(){ vec2 p = vUv - vec2(${B.at[0].toFixed(3)}, ${(1 - B.at[1]).toFixed(3)}); p.x *= uAspect; float r = length(p) / ${B.reach.toFixed(3)};
            vec3 c = mix(uGlow, uMid, smoothstep(0.0, ${B.midAt.toFixed(3)}, r)); c = mix(c, uEdge, smoothstep(${B.midAt.toFixed(3)}, 1.0, r)); gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    f2Card.frustumCulled = false;
  }
  if (f2Card.parent !== parent) parent.add(f2Card);
  f2Card.visible = on;
  if (!on) return;
  const D = pos.distanceTo(tgt) + F2_BACKDROP.behind;
  const world = pos.clone().add(tgt.clone().sub(pos).normalize().multiplyScalar(D));
  f2Card.position.copy(parent.worldToLocal(world));
  f2Card.lookAt(pos);
  const h = 2 * D * Math.tan((fovDeg * Math.PI) / 360) * 1.25;
  f2Card.scale.set(h * aspect, h, 1);
  (f2Card.material as THREE.ShaderMaterial).uniforms.uAspect.value = aspect;
}
/** F2: the insert's lens (vertical fov, degrees) */
const INSERT_FOV = 13;
/** F2: the sun on the face (distance from the eyes, m; power) and a warm fill over the whole head (the hemisphere's
 *  level, its sky colour): sweep 9, the crown sat nearly black outside the slit of sun */
const INSERT_KEY = { dist: 1.4, power: 3.4 };
const INSERT_FILL = { level: 0.12, sky: 0xffc890 };
/** F2 (16:9): the aim sits this far below the eyes (m), so the face rides up and the read-along lies under the muzzle,
 *  not across it */
const INSERT_AIM_DOWN = 0.03;
/** F2: the jungle's instanced grass light in the insert (1 = as lit; lower sinks the near blades at the frame's edges into shade) */
const INSERT_GRASS_DIM = 0.1;
/** F2: the camera's distance from the tiger's eyes, start → end of the creep (m; landscape / portrait). The 9:16
 *  start was 2.3, behind the jungle's dark foreground (the first 0.3 s of the insert were black frames, mv-05) */
const INSERT_DIST = { l: [1.3, 1.12], p: [2.15, 2.0] };
/**
 * The snatch (sweep 7: the bird used to vanish in plain view, its 3 m fan with it, as the cat passed in front).
 * The startled train drops and closes as the cat bursts out (to FAN_STARTLED over FAN_DROP s from the leap's start),
 * so nothing is in the cat's way; its jaws take the bird by the neck when they reach GRAB.x, and it is carried off on
 * the cat's far side (its neck at the jaw + GRAB.pin, tilted by GRAB.tilt, the body hanging beyond the cat), the
 * loose feathers bursting there. MOUTH places the jaw from the model's face point (along the heading, down).
 */
const FAN_STARTLED = 0.3;
const FAN_DROP = 0.24;
const GRAB = { x: 0.12, snap: 0.05, pin: new THREE.Vector3(0, -0.04, -0.16), tilt: { x: 0.3, z: 0.35 } };
const MOUTH = { fwd: 0.1, down: 0.12 };
/** where the bird is held (its neck, bird space) */
const BIRD_NECK = new THREE.Vector3(0, 0.88, 0.17);
/** shot F2 (the tiger's eyes in the grass) cuts in this long before "tiger"; F3 (the pounce) this long before "turn" */
const EYES_CUT = 0.2;
const POUNCE_CUT = 0.28;
/** the shutter during the pounce (shorter: a blur, not a row of copies) */
const LEAP_SHUTTER = 0.28;
/** the loose feathers left drifting after the pounce, and the depth between their layers (m) */
const FEATHERS = 7;
const FEATHER_LAYER = 0.13;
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
  jungle: Jungle;
  jungleSet: THREE.Group;
  peacock: Peacock;
  feathers: PeacockFeather[];
  doorSet: THREE.Group;
  door: FrontDoor;
  stork: Stork;
  mtiger: ModelTiger;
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

/**
 * The tiger's whole performance as data (a drop-in point: a real rigged model can replace
 * v2-jungle.ts's TigerHead / TigerLeap and read the same numbers).
 *   headVisible  the face is in the grass (shot F2 until the pounce)
 *   eyesOpen     0..1 the eyes open on "tiger"; eyeGlow 0..1 the eyeshine
 *   leapU        0..1 along the pounce (JUNGLE.LEAP_FROM → LEAP_TO), -1 = not leaping
 */
export function tigerPose(t: number, ft = t) {
  const leapT0 = T.turn - LEAP_LEAD;
  const lu = seg(t, leapT0, leapT0 + LEAP_DUR);
  // the pounce: along LEAP_FROM → LEAP_TO, an arc, nose pitched along the arc's slope
  const pos = LEAP_FROM.clone().lerp(LEAP_TO, lu);
  pos.y = RUN_Y + LEAP_ARC * Math.sin(Math.PI * lu);
  const d = LEAP_TO.clone().sub(LEAP_FROM);
  const yaw = Math.atan2(d.z, -d.x);
  const slope = (LEAP_ARC * Math.PI * Math.cos(Math.PI * lu)) / d.length();
  return {
    // (it appears with the F2 cut, so that switches on the output frame's time ft: no half-faded face on the cut frame)
    headVisible: ft >= T.tiger - EYES_CUT && t < leapT0 + 0.05,
    eyesOpen: smooth(seg(t, T.tiger + EYES_LAG, T.tiger + EYES_LAG + 0.2)),
    eyeGlow: smooth(seg(t, T.tiger + EYES_LAG, T.tiger + EYES_LAG + 0.35)),
    leapU: lu > 0 && lu < 1 ? lu : -1,
    pos,
    yaw,
    pitch: -Math.atan(slope) * 0.8,
    clipT: (t - leapT0) * RUN_RATE,
  };
}
/** F2: the real tiger crouched in the grass, its face at JUNGLE.EYES, looking at the bird */
function poseTigerInsert(t: number, open: number) {
  const M = W.mtiger;
  const toBird = V3(0, 0, -0.2).sub(JUNGLE.EYES);
  const yaw = Math.atan2(toBird.z, -toBird.x);
  M.pose({ t, pos: V3(0, 0, 0), yaw, clipT: RUN_POSE_T, pitch: INSERT_PITCH });
  // move the whole cat so the point between its eyes lands on JUNGLE.EYES (a hair of breathing)
  const off = JUNGLE.EYES.clone().sub(M.faceWorld()).add(V3(0, -CROUCH_SINK + 0.004 * Math.sin(t * 2.6), 0));
  M.group.position.add(off);
  // the hand-placed blades (v2-jungle.ts TigerHead) turn to face the same way, so they frame the real face
  const f = toBird.setY(0).normalize();
  const H = W.jungle.tigerHead.group;
  H.rotation.set(0, Math.atan2(f.x, f.z), 0);
  H.position.copy(JUNGLE.EYES).sub(V3(0, 0.035, 0.13).applyAxisAngle(V3(0, 1, 0), H.rotation.y));
}
/** the jaw (world): the model's face point, MOUTH.fwd along the heading and MOUTH.down below (the cat must be posed) */
function mouthWorld(yaw: number) {
  const fwd = V3(-Math.cos(yaw), 0, Math.sin(yaw));
  return W.mtiger.faceWorld().addScaledVector(fwd, MOUTH.fwd).add(V3(0, -MOUTH.down, 0));
}
/**
 * When the jaws reach the bird (GRAB.x): the jaw's lead on the body is measured once from the posed model, then the
 * straight path gives the time. (Measured, not stepped frame to frame, so any frame renders the same on its own.)
 */
let grabCache: { t: number; u: number; key: number } | undefined;
function grabAt() {
  const leapT0 = T.turn - LEAP_LEAD;
  if (grabCache && grabCache.key === leapT0) return grabCache;
  const tg = tigerPose(leapT0 + LEAP_DUR * 0.55);
  W.mtiger.pose({ t: 0, pos: tg.pos, yaw: tg.yaw, pitch: tg.pitch, clipT: tg.clipT });
  W.mtiger.group.updateMatrixWorld(true);
  const lead = mouthWorld(tg.yaw).x - tg.pos.x;
  const u = clamp01((LEAP_FROM.x + lead - GRAB.x) / (LEAP_FROM.x - LEAP_TO.x));
  grabCache = { t: leapT0 + LEAP_DUR * u, u, key: leapT0 };
  console.warn(`[ic v2] the snatch: jaw lead ${lead.toFixed(3)} m, grab at u ${u.toFixed(3)} (t ${grabCache.t.toFixed(3)})`);
  return grabCache;
}
/** shot F: the peacock fans, the tiger watches and pounces, the feathers drift */
function poseJungle(t: number, ft: number, shot: Shot) {
  const liftEnd = T.tail - CUT_LEAD;
  // the side shot's rise: the hero eases fan into its lift twice (Peacock.pose: lift, then each row's lf), which bunched the
  // whole 107° swing into about 5 frames, a row of ghost copies of the train (59.67-59.8). So fan is the inverse of those eases,
  // taken from one minJerk over the window: the train itself swings on a single bell curve
  const liftU = minJerk(seg(t, T.peacock + FAN_START, liftEnd));
  const liftK = smooth(seg(t, T.peacock + FAN_START, T.peacock + FAN_START + 0.08));
  const fan = (t < liftEnd ? LIFT_FAN * invSmooth(liftK * (LIFT_ROW + (1 - LIFT_ROW) * invSmooth(liftU))) : LIFT_FAN) + (1 - LIFT_FAN) * smooth(seg(t, liftEnd, T.tail + FAN_FULL));
  const leapT0 = T.turn - LEAP_LEAD;
  const lu = seg(t, leapT0, leapT0 + LEAP_DUR);
  const grab = grabAt();
  // startled: the train drops and closes as the cat bursts out
  const startle = smooth(seg(t, leapT0, leapT0 + FAN_DROP));
  const fanNow = lerp(fan, FAN_STARTLED, startle);
  // carried: from the grab until the cat is out of the frame (the leap's end)
  const held = t >= grab.t ? smooth(seg(t, grab.t, grab.t + GRAB.snap)) : 0;
  W.peacock.group.visible = lu < 1;
  W.peacock.pose({
    t,
    fan: fanNow,
    rowLag: LIFT_LAG,
    drape: 1 - held,
    shiver: smooth(seg(t, T.tail + FAN_FULL, T.tail + FAN_FULL + 0.3)) * (1 - startle),
    head: { yaw: 0.25 * Math.sin(t * 1.7) * (1 - fan) + (t > T.tiger ? 0.35 * smooth(seg(t, T.tiger, T.tiger + 0.3)) : 0), pitch: 0.05 * Math.sin(t * 2.3) },
  });
  const tg = tigerPose(t, ft);
  W.jungle.update(t, { wind: 1, part: smooth(seg(t, T.tiger - 0.3, T.tiger + 0.1)), dim: shot === 'F2' ? INSERT_GRASS_DIM : 1, dome: !(shot === 'F2' && F2_BACK_ON) });
  W.jungle.tigerHead.group.visible = tg.headVisible;
  W.jungle.tigerHead.showFace(!MODEL_FACE, true);
  if (MODEL_FACE) W.jungle.tigerHead.placeEyes(EYE_SET.half, EYE_SET.fwd, EYE_SET.up, EYE_SET.size);
  W.jungle.tigerHead.pose({ open: tg.eyesOpen, glow: tg.eyeGlow, t });
  W.jungle.leap(-1);
  // the real tiger: crouched in the grass for the eyes insert, then the pounce
  const leaping = tg.leapU > 0;
  W.mtiger.group.visible = leaping || (MODEL_FACE && tg.headVisible);
  if (leaping) W.mtiger.pose({ t, pos: tg.pos, yaw: tg.yaw, pitch: tg.pitch, clipT: tg.clipT });
  else if (MODEL_FACE && tg.headVisible) poseTigerInsert(t, tg.eyesOpen);
  // the bird in the jaws: its neck pinned at the jaw (+ GRAB.pin, in the cat's heading frame), the body beyond the cat
  const B = W.peacock.group;
  B.position.set(0, 0, 0);
  B.rotation.set(0, 0, 0);
  if (held > 0 && leaping) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(GRAB.tilt.x * held, 0, GRAB.tilt.z * held, 'ZXY'));
    const pin = mouthWorld(tg.yaw).add(GRAB.pin.clone().applyAxisAngle(V3(0, 1, 0), tg.yaw));
    const to = pin.sub(BIRD_NECK.clone().applyQuaternion(q));
    B.quaternion.copy(q);
    B.position.copy(to.multiplyScalar(held));
  }
  // the loose feathers: shaken loose at the strike, rocking down through the sun, eyes to the lens
  const t0 = grab.t;
  const cam = V3(0.2, 0.9, 4.0);
  W.feathers.forEach((f, i) => {
    const a = t - t0 - i * 0.025;
    f.group.visible = a > 0;
    if (a <= 0) return;
    const s1 = ((i * 0.618) % 1) - 0.5;
    const s2 = ((i * 0.377) % 1) - 0.5;
    const burst = 1 - Math.exp(-a * 6);
    // each feather keeps its own depth layer (FEATHER_LAYER apart, toward the lens) and rocks mostly about the view
    // axis, so two never pass through each other as they fall (the probe found them crossing by up to 46 px)
    const p = V3(s1 * 1.3 * burst + Math.sin(a * 2.4 + i) * 0.06, 0.85 + s2 * 0.5 + 0.4 * burst - 0.26 * a, 0.2 + i * FEATHER_LAYER * burst);
    // face the lens (its +z toward the camera), rocking as it falls, its length pointing down-ish
    const look = new THREE.Matrix4().lookAt(cam, p, V3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(look);
    q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * Math.sin(a * 2.6 + i), 0.15 * Math.sin(a * 1.7 + i * 1.3), Math.PI + s1 * 1.2 + 0.45 * Math.sin(a * 1.9 + i * 2))));
    f.pose({ pos: p, quat: q, curl: 0.18 + 0.12 * Math.sin(a * 3 + i), t, flutter: 0.4 });
  });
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
    case 'F': {
      // from the side, the long train trailing on the ground; a cut on "tail" to the front as it rises; one
      // slow pull back from there (on "big" it shows how big it is next to the bird), at rest by the cut
      const cutT = T.tail - CUT_LEAD;
      const e1 = ft < cutT ? 0 : 1;
      const e2 = e1 ? minJerk(seg(t, cutT, b)) : 0;
      const p0 = P ? V3(-3.2, 0.95, 1.2) : V3(-3.3, 0.7, 0.85);
      const p1 = P ? V3(0.1, 1.0, 4.4) : V3(0.15, 0.92, 3.5);
      const p2 = P ? V3(0.12, 1.15, 6.0) : V3(0.22, 1.05, 4.9);
      pos = e1 ? p1.clone().lerp(p2, e2) : p0.clone().add(V3(0.25, 0, 0.2).multiplyScalar(minJerk(seg(t, a, cutT))));
      const t0 = V3(0.15, 0.5, -0.65);
      const t1 = P ? V3(0.1, 1.05, -0.4) : V3(0.15, 0.95, -0.4);
      const t2 = P ? V3(0.15, 1.1, -0.4) : V3(0.32, 1.0, -0.4);
      tgt = t0.clone().lerp(t1, e1).lerp(t2, e2);
      fov = fovFor(ctx, lerp(30, 34, e1), 0.62);
      ap = lerp(0.012, 0.02, e1);
      focus = pos.distanceTo(e1 > 0.5 ? V3(0, 1.0, -0.3) : V3(0, 0.6, -0.4));
      break;
    }
    case 'F2': {
      // the insert: the tiger's face behind a screen of blades; its eyes open on "tiger"; a slow creep in
      const e = minJerk(u);
      const head = W.jungle.tigerHead.group;
      const fwd = V3(Math.sin(head.rotation.y), 0, Math.cos(head.rotation.y));
      const side = V3(fwd.z, 0, -fwd.x);
      const eyes = JUNGLE.EYES.clone();
      const dd = P ? INSERT_DIST.p : INSERT_DIST.l;
      pos = eyes.clone().addScaledVector(fwd, lerp(dd[0], dd[1], e)).addScaledVector(side, P ? 0.0 : 0.02).add(V3(0, 0.01, 0));
      tgt = eyes.clone().add(V3(0, P ? 0.0 : 0.005 - INSERT_AIM_DOWN, 0));
      fov = fovFor(ctx, INSERT_FOV, P ? 0.42 : 0.6);
      ap = 0.0016;
      focus = pos.distanceTo(eyes);
      break;
    }
    case 'F3': {
      // wide again: the pounce blurs across the lens toward the bird; after it, the loose feathers drift
      // down through the sun and the camera settles on them
      const e = minJerk(seg(t, a, b));
      pos = P ? V3(0.12, lerp(1.1, 1.0, e), lerp(5.5, 5.0, e)) : V3(0.22, lerp(1.0, 0.92, e), lerp(4.45, 4.0, e));
      tgt = P ? V3(0.12, lerp(1.1, 0.85, e), -0.3) : V3(lerp(0.3, 0.1, e), lerp(1.0, 0.82, e), -0.3);
      fov = fovFor(ctx, lerp(34, 30, e), 0.62);
      ap = 0.02;
      focus = pos.distanceTo(V3(0, 1.0, -0.2));
      // (9:16: the frame holds still and the cat crosses it, blurred; the camera no longer pans with it)
      break;
    }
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
  // the tiger's close-up: its soft backdrop (F2_BACKDROP)
  if (W) f2Backdrop(W.jungleSet, pos, tgt, fov, cin.pxW / cin.pxH, s === 'F2' && F2_BACK_ON);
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
    case 'F2': {
      const e = JUNGLE.EYES;
      // the sun comes from the face's upper left (v2-tiger.ts TIGER_KEY_LOCAL, turned with the head); the face's
      // own shader gobos it into a slit across the eyes (BAND), the rest of the face in the grass's shade
      const sunDir = TIGER_KEY_LOCAL.clone().applyAxisAngle(V3(0, 1, 0), W.jungle.tigerHead.group.rotation.y);
      R.set({
        sub,
        key: { pos: e.clone().addScaledVector(sunDir, INSERT_KEY.dist), target: e.clone().add(V3(0, 0.0, 0)), color: 0xfff0d2, power: INSERT_KEY.power, angle: 0.2, penumbra: 0.5, soft: 0.01 },
        top: { pos: e.clone().add(V3(0.5, 2.0, -0.4)), target: e.clone().add(V3(0, 0.12, 0)), color: 0xffd090, power: 0.35, angle: 0.08, penumbra: 0.7 },
        rimA: { pos: e.clone().add(V3(0.9, 0.4, -0.7)), target: e, color: 0xffb060, power: 0.9, angle: 0.25, penumbra: 0.7 },
        rimB: { pos: e.clone().add(V3(-1.0, 0.2, 0.6)), target: e, color: 0x6fae5a, power: 0.1, angle: 0.6, penumbra: 0.7 },
        fill: INSERT_FILL.level,
        fillSky: INSERT_FILL.sky,
        fillGround: 0x1a1208,
      });
      break;
    }
    case 'F':
    case 'F3':
      R.set({
        sub,
        // a hot sun spot through the canopy onto the fan, a warm rim from behind, a green bounce
        key: { pos: V3(-2.8, 6.2, 3.2), target: V3(0.1, 0.9, -0.2), color: 0xfff0d2, power: 260, angle: 0.3, penumbra: 0.75, soft: 0.5 },
        top: { pos: V3(0.6, 6.0, 1.6), target: V3(0, 1.3, -0.5), color: 0xffe6b0, power: 160, angle: 0.2, penumbra: 0.6 },
        rimA: { pos: V3(2.4, 2.2, -3.4), target: V3(0, 1.0, -0.3), color: 0xffc070, power: 70, angle: 0.5, penumbra: 0.6 },
        rimB: { pos: V3(-2.6, 0.8, 1.0), target: V3(0, 0.7, 0), color: 0x6fae5a, power: 14, angle: 0.6, penumbra: 0.7 },
        fill: 0.22,
        fillSky: 0x6f9a5a,
        fillGround: 0x1a1208,
      });
      break;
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
  samples: (_ctx, t) => (T && t > T.peacock + FAN_START - 0.05 && t < T.tail - CUT_LEAD ? LIFT_SAMPLES : 8),
  shutter: (_ctx, t) => (!T ? 0.5 : t > T.turn - LEAP_LEAD - 0.05 && t < T.turn - LEAP_LEAD + LEAP_DUR + 0.05 ? LEAP_SHUTTER : 0.5),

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
    // the jungle (shot F): its own set and reflections
    const jenv = studioEnv(ctx.cin.renderer, 'jungle');
    const jungleSet = new THREE.Group();
    ctx.group.add(jungleSet);
    const jungle = new Jungle(jenv, ctx.cin.lensUniforms);
    jungleSet.add(jungle.group);
    const peacock = new Peacock({ env: jenv });
    jungleSet.add(peacock.group);
    const mtiger = new ModelTiger(jenv);
    jungleSet.add(mtiger.group);
    const feathers: PeacockFeather[] = [];
    for (let i = 0; i < FEATHERS; i++) {
      const f = new PeacockFeather({ env: jenv, length: 0.55 + 0.35 * ((i * 0.37) % 1), seed: (i * 0.618) % 1 });
      feathers.push(f);
      jungleSet.add(f.group);
    }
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
    await Promise.all([gacha.ready, tongue.ready, row.ready, packets.ready, chili.ready, jungle.ready, peacock.ready, door.ready, stork.ready, pill.ready, rowPill.ready, cone.ready, mtiger.ready, mstork.ready]);
    W = { env, room, rig, gacha, cap, tongue, row, packets, chili, showroom, jungle, jungleSet, peacock, feathers, doorSet, door, stork, mtiger, mstork, pill, pillTag, rowFeather, rowPill, cone, glint };
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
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
    // F: the jungle
    const inF = s === 'F' || s === 'F2' || s === 'F3';
    const inDoor = s === 'G' || s === 'H';
    W.jungleSet.visible = inF;
    W.doorSet.visible = inDoor;
    W.showroom.visible = !inF && !inDoor;
    if (inF) poseJungle(t, sub.frameT, s);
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
    if (inF) {
      cin.scene.background = new THREE.Color(0x030805);
      cin.grade.bloom = 0.1;
      cin.grade.saturation = 1.15;
      cin.grade.flashUnder = 0.1 * hit(t, T.turn + 0.06, 0.09);
    }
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
    if (s === 'F' && W.peacock.group.visible) {
      const an = W.peacock.anchors();
      const pb = cin.project(an.breast);
      const pf = cin.project(an.fanTop);
      const a1 = smooth(seg(t, T.peacock + 0.1, T.peacock + 0.3)) * (1 - smooth(seg(t, T.tail - 0.25, T.tail)));
      const a2 = smooth(seg(t, T.big - 0.1, T.big + 0.12));
      if (pb.visible) tagLine(c, pb.x, pb.y, pb.x - (P ? 40 : 260), pb.y - (P ? 220 : 150), V2.prey.label, V2.prey.sub, a1, P ? 1.35 : 1.15, HUD.bone, cin.W);
      if (pf.visible) tagLine(c, pf.x, pf.y + 40, pf.x - (P ? 150 : 420), Math.max(P ? 240 : 170, pf.y - 20), V2.fan.label, V2.fan.sub, a2, P ? 1.35 : 1.15, IC.mint, cin.W);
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
