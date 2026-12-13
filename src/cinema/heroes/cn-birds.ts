import * as THREE from 'three';
import { loadModel, eachMaterial, type ModelInstance } from '../kit/models.ts';
import { SKY } from './cn-world.ts';
import type { Cinema } from '../cinema.ts';

/**
 * THE TWO BIRD-ALIENS (No. 06 "Correct Nest", builder A). "They looked a bit
 * like birds, thought a bit like humans." A real rigged songbird model
 * (`bird` in assets/models.json: the sparrow; `dove` for variety in flocks),
 * driven by its own clips plus bone posing for the poses it has no clip for.
 * THE HEROES ARE THE BULLFINCH (`dove` in assets/models.json: a clean, real
 * songbird; black cap, grey back, white rump). Real dimorphism tells them
 * apart: HE has the male's orange-red breast (warm), SHE the female's soft
 * grey-buff (cool). The alien touch is only a faint iridescent sheen. Its
 * single clip is a flight loop, so every grounded pose (perch, sit, lie,
 * peck, point) is built from bones in perch(). The sparrow (`bird`) remains
 * available (model: 'bird'). Never humans, never robots.
 *
 * Units: metres. A bird is BIRD.length (0.34 m) from bill tip to tail tip by
 * default: a big, crow-sized songbird next to 5.5 cm river stones.
 * Facing: yaw 0 = the beak points toward +z; yaw = π/2 → toward +x.
 * `pos` is the ground point under the bird (between its feet; for 'lie', the
 * point its back rests on).
 *
 * ---------------------------------------------------------------- API
 *   const him = new Bird('him', { env: cin.envMap })     // 'him' | 'her' | 'elder' | 'flock' (model: 'dove' default)
 *   await him.ready; group.add(him.group)
 *   him.pose({                       // every sub-frame (pure function of time)
 *     t,                             // seconds (breathing, idle clip, flap)
 *     pos, yaw?, pitch?, roll?,      // placement; pitch/roll tilt the whole body (radians)
 *     action?,                       // 'idle' (default: standing, small head turns from the Look clip)
 *                                    // 'peck' (u = 0..1 through one peck: 0.5 = the beak at its lowest)
 *                                    // 'carry' (standing, head low, beak just open: a stone in it)
 *                                    // 'shake' (a feather shake; u 0..1)
 *                                    // 'sit' (settled low on its belly, legs tucked: brooding on a nest)
 *                                    // 'lie' (lying in the grass as a bird lies: settled on its belly, chest up,
 *                                    //        head tipped back to the stars; NOT on its back, which reads as dead;
 *                                    //        `wing` 0..1 + `side` reaches one wing toward the other)
 *                                    // 'nuzzle' (sitting, head tipped against the other's: pass `look` = the
 *                                    //        other's headWorld())
 *                                    // 'point' (standing tall, one wing raised to point along `aim`)
 *                                    // 'liftoff' (u 0..1: crouch, jump, first wingbeats; move pos up yourself)
 *                                    // 'fly' (flapping, the Fly clip at `flap` beats/s)
 *                                    // 'glide' (wings held out)
 *                                    // 'land' (u 0..1: wings flare and brake, feet down, fold)
 *     u?,                            // 0..1 progress through one-shot actions
 *     flap?,                         // wingbeat rate multiplier for 'fly' (1)
 *     look?,                         // world point the head turns toward (within a natural range)
 *     head?: { yaw?, pitch?, tilt? },// extra head turn after `look` (radians)
 *     aim?, side?, wing?,            // 'point': world direction to point along, 'L' | 'R' (R), 0..1 raise
 *     breathe?,                      // breathing amplitude (1)
 *     scale?,                        // size multiplier (1 = BIRD.length)
 *     clipT?,                        // override the clip time (s)
 *     beak?,                         // 0 closed (the default in EVERY pose, clips included) .. 1 open
 *
 *   CLOSE-UP LIMIT: the models are low-poly (the bullfinch ~2k faces). Keep a bird at most about a
 *   third of the frame height; closer, the silhouette turns angular. Shallow focus and rim light help.
 *   })
 *   him.beakWorld()                  // bill tip (world): where a held stone sits (Nest.update({ held }))
 *   him.headWorld() / him.eyeWorld() // for framing, focus and HUD
 *   him.chestWorld()                 // body centre
 *   profileShot(cin, [him, her], { az?, dist?, height?, fov? })  // a tender rim-lit three-quarter two-shot
 *                                    //   (returns { pos, target, fov, focus, aperture } for cin.shot, plus
 *                                    //   `clear`: grass partings along the sightline for CnWorld.update)
 *
 *   const flock = new Flock(n, { env, model?: 'dove' | 'bird' | 'mix' })   // bullfinches by default (half
 *                                    //   male, half female colouring); 'bird' = sparrows
 *   await flock.ready; group.add(flock.group)
 *   flock.update(t, (i) => BirdPose)  // pose member i
 *   flock.birds[i]                    // each member is a Bird
 */

export const BIRD = {
  /** bill tip to tail tip (m) */
  length: 0.34,
  /** the model ids used (credit them on the end card) */
  models: ['bird', 'dove'] as const,
};

const NOFOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnnofold') === '1';
const DBG_ALBEDO = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnbirddbg') === '1';
/** look-dev: `?cnuvmark=u0,v0,u1,v1` paints the bullfinch's texels in that uv box red (which part of the model is that?) */
const DBG_UVMARK = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnuvmark') : null;
/** plumage correction over the feather texture: pale → buff, red patches → chestnut (0..1), overall gain */
const PLUMAGE = { buff: 1.0, buffRGB: [0.066, 0.047, 0.03], streakRGB: [0.03, 0.019, 0.012], chestnut: 1.0, gain: 1.0 };
/** edge padding passes for alpha cut-out feather textures (texels) */
const PAD_PASSES = 12;
/** the bill: where it starts along head → tip (0..1), its radius (× length), its horn colour (linear) */
const BEAK = { start: 0.42, radius: 0.32, horn: [0.075, 0.062, 0.05] };
/** the dove's (bullfinch's) grounded posture: body tilt (rad, nose up), leg aims, wing fold aims [back/fwd, up, out], hand roll */
export const DOVE = {
  tilt: 0.42,
  sitTilt: 0.3,
  lieTilt: 0.3,
  /** 'lie': how far it leans toward the other bird (rad, × wing) */
  lean: 0.08,
  thigh: 0.9,
  shin: 0.55,
  sitLeg: 2.2,
  sitSink: 0.035,
  /** 'sit' / 'nuzzle': the legs tuck up into the belly feathers (the knee chain's scale; 1 = legs out). A brooding
   *  bird shows no legs: sat on the seven stones, hers stuck out in front of her belly (24.3-28.2) */
  sitTuck: 0.2,
  lieSink: 0.06,
  hum: [1.0, 0.2, 0.08],
  fore: [1.0, 0.1, 0.0],
  hand: [1.0, 0.15, -0.08],
  rollHum: 1.57,
  rollFore: 0,
  roll: 0.6,
  /** the right wing's roll direction relative to the mirrored left (its bones aren't mirrored) */
  rSign: 1,
  rollHumR: -0.8,
  rollR: 0.6,
  foreR: [1.0, 0.1, -0.35],
  handR: [1.0, 0.15, -0.3],
  /** settled ('sit', 'nuzzle', 'lie'): the right wing's forearm and hand aims, as standing. Folding the hand in
   *  ([1, 0.1, -0.5] / [1, 0.15, -0.6]) tucked the outer wing seen from the front (235.6) but crossed the hand over the
   *  back: from behind and above its black primaries stuck out of the far flank as a fan (229.5-233.5, 24.2-26.5).
   *  Rejected; the flare at 235.6 stays open */
  lowForeR: [1.0, 0.1, -0.35],
  lowHandR: [1.0, 0.15, -0.3],
  /** settled: the left wing's (its bones are not mirrored, so its own values) */
  lowFore: [1.0, 0.1, 0.0],
  lowHand: [1.0, 0.15, -0.08],
  /** 'sit' only: the left wing's forearm aim, down and in against the flank. At `lowFore` its leading edge rose above
   *  the back, and seen from above and behind (intro E, 23.6-28.2, both aspects) its underside, lit by the nest, stood
   *  over her back as a flat tan card. `?cndove=sitFore=1,0.1,0` = before */
  sitFore: [1.0, -0.1, -0.1],
  /** standing with `BirdPose.tuck` (a bird about to settle: intro E's landing): the left forearm's aim at tuck 1. At
   *  `sitFore` the standing wrist poked a small tan point through the mantle at her shoulder (23.75); less in, more down */
  tuckFore: [1.0, -0.15, -0.05],
  /** settled: the hands' roll (the primaries' fan turned flat against the flank, not out sideways) */
  lowRoll: 0.6,
  lowRollR: 0.6,
  /** lying ('lie', 'nuzzle'): the right hand's roll (look-dev while it is tuned: the flared primaries held the outro
   *  pair 7 cm apart at the heads) */
  lieRollR: 0.6,
  peckNeck: 0.9,
  peckHead: 0.5,
};
/** look-dev: `?<param>=key=1,0.15,-0.5;key2=0.2` overrides an object's fields (numbers or comma lists) */
function lookDev(o: object, param: string) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get(param) : null;
  if (q)
    for (const kv of q.split(';')) {
      const [k, v] = kv.split('=');
      const vs = v.split(',').map(Number);
      (o as Record<string, unknown>)[k] = vs.length > 1 ? vs : vs[0];
    }
}
/** look-dev: `?cndove=lowHandR=1,0.15,-0.5;sitTuck=0.2` */
lookDev(DOVE, 'cndove');
/** the sparrow's Bite clip: head up / beak lowest / back up (s), for 'peck' u 0 → 0.5 → 1 */
const PECK_CLIP = { up: 1.3, low: 1.6, end: 1.875 };
/** the female bullfinch's breast tint (multiplies the texel's luminance) */
const FEMALE = [1.2, 1.04, 0.92];
/** the highest a bird's gaze goes (rad above horizontal) */
/** 'point': the most the shoulder turns from the open wing toward the aim (rad): turned further, the skin weighted to
 *  the shoulder tore a grey seam across the breast (No. 06's bridge A, the wing raised to the star, 167.0-169.6) */
const POINT_MAX_TURN = 0.55;
const LOOK_MAX_EL = 0.7;
/** the jaw at rest: an extra close (rad, about the bird's side axis) so the beak never hangs open */
export const JAW = { close: -0.3 };
/** per model: the extra turn that shuts the beak at rest, and the turn for a fully open beak (`beak: 1`) */
export const JAWS: Record<'bird' | 'dove', { close: number; open: number }> = { bird: { close: -0.3, open: 0.55 }, dove: { close: -0.2, open: 0.45 } };
/** a grounded bird's tail scale (the model's tail is fanned; a resting sparrow's is closed) */
const TAIL_REST = 0.68;
/** Loop subdivision levels for the sparrow's body (rounder silhouette in close-ups) */
const SUBDIV = 1;
/** Loop subdivision levels for the bullfinch (`dove`, ~2.5k faces as modelled): one level smooths the faceted breast,
 *  cap and wing planes that read as folded card at full size (sweep 7: 23.6-28.2, 186, 198, 234.9). Look-dev:
 *  `?cnsubdiv=0` shows the model as it ships. */
const DOVE_SUBDIV = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnsubdiv') !== null ? Number(new URLSearchParams(location.search).get('cnsubdiv')) : 1;
/** subdivided geometry per source geometry (every bullfinch of a flock shares one) */
const subCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** the eye: its spot in the feather texture (uv), how far it sits out of the head and its radius (mesh units) */
const EYES = {
  bird: { uv: [0.711, 0.318], out: -0.12, r: 0.36, catch: 0.2 },
  dove: { uv: [0.371, 0.254], out: -0.04, r: 0.16, catch: 0.22 },
};
/** the bullfinch's eye, a wet bead set exactly over the texture's painted eye (uv `uv`: its pupil) and carried by the
 *  SKIN there (the face's vertices follow the head and the neck, about 2:1, so a bead fixed to the head bone slid off the
 *  painted iris whenever the head turned: two eyes a side, 235.4). `iris`: the painted iris's uv radius; the bead's
 *  visible disc is `disc` × that; `embed`: how deep its centre sits (× radius: 0.7 leaves a low dome, no goggle);
 *  its iris: a dark chestnut-brown ring (`pupil`..`ring`, fractions of the visible cap) round a black pupil.
 *  The painted iris itself (an orange ring twice a real eye's size) is inked out to the face's black out to
 *  `surround` × its radius, so the bead is the only eye */
/** the bullfinch's belly fringe (its lower feather fan, this uv box [u0, v0, u1, v1]): toned to a soft grey (luminance
 *  capped at `cap`, × `gain`, blended `k`) and its alpha scallops trimmed (`trim`: the alpha remapped before the
 *  0.5 cut-out), so it reads as down under the belly, not a bright scalloped hem. `cut` 1 drops the fringe's upper
 *  band of cards (v in `cutV`) while the bird lies ('lie', 'nuzzle'; Bird.frCut): lit or unlit, their jagged polygon outline showed down the side of her belly at the
 *  nuzzle (235.6), a pale ragged frill with their glint (`spec` 0) and a dark ragged strip without it (`spec` 1); the
 *  body is closed behind them, so the belly's own soft lower side shows. The lower band (v 0.8-1) stays, and sitting
 *  birds keep the whole fringe: it closes the gap under the folded wing (cut, the lit nest showed through there as a
 *  tan sliver in intro E, 24.2-26.5). `spec` takes the
 *  specular, sheen and thin film off what is left */
const FRINGE = { box: [0.34, 0.7, 0.68, 1.0], cap: 0.4, gain: 0.62, k: 0.95, trim: [0.5, 0.95], spec: 1, cut: 1, cutV: [0.69, 0.8] };
lookDev(FRINGE, 'cnfringe');
/** close-up plumage, opt-in per bird (Bird.plumeK, 0..1; on only for intro E's sitting close, 23.6-28.2, so every other
 *  bird shot is pixel-identical: the 28 other bird times, both aspects). At full size the model's smeared texture read as
 *  a smooth grey plastic shell, a comb of black hairlines for a tail and a dark rope under the belly (critic-l w2 #1).
 *  - feathers: rest-space cells (`cell` across the model's longest extent, its wingspan, so they ride the skin and never
 *    swim), `long` < 1 stretches them along the body (rest z: head +z, tail -z); each is lighter toward its tailward tip
 *    (`grad`) with a soft shadow under that tip (`crease`, `soft` wide) and a value of its own (`vary`); off the wing and
 *    tail fans (uv box `fan`), which carry painted feathers already;
 *  - the belly: the rope was a dark feather fan hanging under her belly (uv box `belly`, found with ?cnuvmark=): toned to
 *    a warm grey-buff (`bellyRGB`) with the feathers on it, its normals turned down toward the lit nest (`bellyDown`: in
 *    the landing crouch, 23.6-23.9, its edge-on cards hung as a cool grey flap under the warm belly); `bellyCut` 1 drops
 *    it instead (the toned fringe behind it showed as the same dark band: rejected);
 *  - the tail: its feathers are separate cards at their own heights in a cupped fan, edge-on to this camera; the cards
 *    behind rest z `tailZ` close toward the midline (`tailX`) and flatten toward the fan's mid surface (`tailY`; the surface
 *    y = tailMid[0] + (z - tailMid[1]) × tailMid[2]), so they overlap into one closed tail; `tail` (the tail base's scale)
 *    and `tailPitch` (its turn) stay neutral: x shortened it to a stub, y/z left the comb, a pitch down pushed it into the rim;
 *  - off: `tilt` (a per-feather normal tilt: it blotched the nest-lit breast into a reptile mosaic) and `bite` (feather bites
 *    out of the edge-on silhouette, 1 = none: at 0.3-0.4 a thin pale line showed along her back) */
const PLUME = { cell: 65, long: 0.7, crease: 0.3, soft: 0.6, grad: 0.28, vary: 0.06, tilt: 0.0, rim: [0.0, 0.25], bite: 1, belly: [0.36, 0.4, 0.72, 0.7], bellyRGB: [0.4, 0.35, 0.3], bellyCut: 0, bellyDown: 0.7, fan: [0.0, 0.4, 0.72, 1.0], tail: [1, 1, 1], tailPitch: [0, 0, 0], tailX: 0.3, tailZ: [-5.0, -6.5], tailY: 0.65, tailMid: [3.26, -5.75, 0.25] };
lookDev(PLUME, 'cnplume');
const DOVE_EYE = { uv: [0.3757, 0.2581], iris: 0.0257, disc: 0.62, embed: 0.6, pupil: 0.4, ring: 0.94, irisRGB: [0.17, 0.085, 0.045], surround: 1.15 };
const CATCH_GEO = new THREE.SphereGeometry(1, 10, 8);
const CATCH_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.7) });
/** the 'lie' pose: chest raised (rad), sunk into the grass / shifted back (× length), legs folded, head tipped back */
export const LIE = { recline: 0.12, lift: 0.24, back: 0.0, leg: 0.9, knee: 1.2, chin: 0.35, lean: 0.2 };
/** how a wing folds against the body (tuned by eye against the sparrow) */
export const FOLD = { back: 0.95, down: 0.65, out: -0.05, roll: 0.9, len: 0.28, elbow: 0.0 };
/**
 * the bullfinch's folded wing shades as a curved surface, not a flat feather card (sweep 7: at close range the wing was
 * one evenly lit plane, 186, 198, 235.6). In the vertex shader each wing vertex's normal bends toward the body's
 * outward direction there (radial from the body's axis, hips to neck, as posed this frame), by `k` × how much the
 * vertex follows the wing bones (`bones`: skin weight per bone-name pattern; the scapulars on the back half). Each of a
 * feather card's two faces keeps its own side (the bend never turns a normal through the card). Look-dev:
 * `?cnwingbend=0` shows the flat cards.
 */
export const WING_BEND = {
  k: typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnwingbend') !== null ? Number(new URLSearchParams(location.search).get('cnwingbend')) : 0.5,
  /** the bend fades out where a card is edge-on to the radial (|n·r| below edge[0]) and is whole above edge[1] */
  edge: [0.08, 0.4],
  bones: [
    [/Shoulder|Elbow|Wrist|Finger/, 1],
    [/Scapula/, 0.5],
  ] as [RegExp, number][],
};
/** the per-vertex wing weight (`aWing`, 0..1) from the skin weights (once per shared geometry) */
function markWing(mesh: THREE.SkinnedMesh) {
  const g = mesh.geometry as THREE.BufferGeometry;
  if (g.getAttribute('aWing')) return;
  const si = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const sw = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  if (!si || !sw) return;
  const per = mesh.skeleton.bones.map((b) => WING_BEND.bones.find(([re]) => re.test(b.name))?.[1] ?? 0);
  const a = new Float32Array(si.count);
  for (let i = 0; i < si.count; i++) {
    let s = 0;
    for (let c = 0; c < 4; c++) s += (per[si.getComponent(i, c)] ?? 0) * sw.getComponent(i, c);
    a[i] = Math.min(1, s);
  }
  g.setAttribute('aWing', new THREE.BufferAttribute(a, 1));
}

export type BirdWho = 'him' | 'her' | 'elder' | 'flock';
export type BirdAction = 'idle' | 'peck' | 'carry' | 'shake' | 'sit' | 'lie' | 'nuzzle' | 'point' | 'liftoff' | 'fly' | 'glide' | 'land';
/** a bird's surface part (Bird.surfacePartPoints) */
export type BirdPart = 'wingL' | 'wingR' | 'tail' | 'head' | 'body';

export interface BirdPose {
  t: number;
  pos: THREE.Vector3Like;
  yaw?: number;
  pitch?: number;
  roll?: number;
  action?: BirdAction;
  u?: number;
  flap?: number;
  look?: THREE.Vector3Like | null;
  head?: { yaw?: number; pitch?: number; tilt?: number };
  aim?: THREE.Vector3Like;
  side?: 'L' | 'R';
  wing?: number;
  breathe?: number;
  scale?: number;
  clipT?: number;
  /** 0 closed (default, every pose) .. 1 open: open it only on purpose */
  beak?: number;
  /** standing: 0 (default, every pose) .. 1 how far the left forearm folds down and in toward `DOVE.tuckFore`, for a bird
   *  about to settle (intro E's landing on the lit nest: at `DOVE.fore` the leading edge stood over her back line as a
   *  tan card). Folding every standing bird so drooped their primaries toward the legs (ch HERE, 97.5): rejected */
  tuck?: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** plumage looks: base tint (multiplies the feather texture), sheen colour, iridescence */
const LOOK: Record<BirdWho, { tint: string; sheen: string; sheenK: number; irid: number; desat: number }> = {
  him: { tint: '#FFF4E8', sheen: '#FFB45A', sheenK: 0.025, irid: 0.12, desat: 0 },
  her: { tint: '#F4F4F2', sheen: '#7FC8E0', sheenK: 0.025, irid: 0.16, desat: 0.08 },
  elder: { tint: '#E6E2DC', sheen: '#C9D6EE', sheenK: 0.02, irid: 0.06, desat: 0.82 },
  flock: { tint: '#F0EDE8', sheen: '#B8C8E8', sheenK: 0.02, irid: 0.1, desat: 0.1 },
};

/** the sparrow's rig: bone names, clips (names end with these), facing */
const RIG = {
  bird: {
    head: 'head_03',
    beak: 'beak_end_05',
    jaw: 'beak_04',
    hips: 'hips_02',
    tail: 'tail2_end_end_035',
    tailBase: 'tail1_014',
    wingL: ['l_shoulder_017', 'l_wing1_018', 'l_wing2_019'],
    wingR: ['r_shoulder_020', 'r_wing1_021', 'r_wing2_022'],
    tipL: 'l_wing2_end_00',
    tipR: 'r_wing2_end_023',
    legs: ['l_hip_06', 'r_hip_024'],
    knees: ['l_knee_07', 'l_knee1_025'],
    toes: ['l_ball_09', 'l_ball1_027'],
    toeEnds: ['l_fingers1_end_011', 'l_fingers2_end_029'],
    ankles: ['l_ankle_08', 'l_ankle1_026'],
    neck: '',
    elbows: ['l_wing1_018', 'r_wing1_021'],
    wrists: ['l_wing2_019', 'r_wing2_022'],
    /** which way the model's beak points in its own space (-1: -z) */
    face: -1,
    clip: { fly: 'AA_Sparrow_Fly', peck: 'Sparrow_Bite', jump: 'Sparrow_Jump', look: 'Sparrow_Look', shake: 'Sparrow_Shake' },
  },
  dove: {
    head: 'Head_M_043',
    beak: 'JawEnd_M_045',
    jaw: 'Jaw_M_044',
    hips: 'Root_M_02',
    tail: 'Tail5_M_030',
    tailBase: 'Tail1_M_023',
    wingL: ['bd_Shoulder_L_048', 'Elbow_L_049', 'Wrist_L_050'],
    wingR: ['bd_Shoulder_R_037', 'Elbow_R_038', 'Wrist_R_039'],
    tipL: 'IndexFinger2_L_052',
    tipR: 'IndexFinger2_R_041',
    legs: ['Hip_L_00', 'Hip_R_03'],
    knees: ['Knee_L_053', 'Knee_R_04'],
    toes: ['Toes_L_058', 'Toes_R_09'],
    toeEnds: ['ToesEnd_L_071', 'ToesEnd_R_022'],
    ankles: ['Ankle_L_054', 'Ankle_R_05'],
    neck: 'Neck_M_042',
    elbows: ['Elbow_L_049', 'Elbow_R_038'],
    wrists: ['Wrist_L_050', 'Wrist_R_039'],
    face: 1,
    // one flight loop only: grounded poses start from the bind pose ('') and are posed by bone
    clip: { fly: 'Take 001', peck: '', jump: '', look: '', shake: '' },
  },
} as const;
type RigId = keyof typeof RIG;

function boneLike(inst: ModelInstance, frag: string) {
  const f = frag.replace(/[\s.:]/g, '_');
  const exact = inst.bone(frag);
  if (exact) return exact;
  for (const [name, b] of inst.bones()) if (name.replace(/[\s.:]/g, '_').includes(f)) return b;
  return undefined;
}

/**
 * average normals across UV seams (the models are low-poly: no hard creases). Only normals facing the same way
 * are averaged: the bullfinch has thin two-sided sheets (feather cards whose two faces share their edge vertices),
 * and summing a front with its back cancels to a garbage normal (a black speck).
 */
function smoothSeams(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  if (!n) return;
  const key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    const g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  }
  const out: number[] = new Array(p.count * 3);
  const a = V(0, 0, 0);
  const b = V(0, 0, 0);
  const sum = V(0, 0, 0);
  for (const g of groups.values()) {
    for (const i of g) {
      a.fromBufferAttribute(n, i);
      sum.set(0, 0, 0);
      for (const j of g) {
        b.fromBufferAttribute(n, j);
        if (a.dot(b) > 0.2) sum.add(b);
      }
      if (sum.lengthSq() < 1e-10) sum.copy(a);
      sum.normalize();
      out[i * 3] = sum.x;
      out[i * 3 + 1] = sum.y;
      out[i * 3 + 2] = sum.z;
    }
  }
  for (let i = 0; i < p.count; i++) n.setXYZ(i, out[i * 3], out[i * 3 + 1], out[i * 3 + 2]);
  n.needsUpdate = true;
}


/**
 * One level of Loop subdivision for a SKINNED mesh (the sparrow is low-poly: this rounds its
 * silhouette for close-ups). Topology is welded by position so UV seams don't crack; new vertices
 * average their parents' uv and skin weights (top 4 joints kept).
 */
function subdivideSkinned(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const si = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
  const sw = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
  const index = geo.getIndex();
  if (!index || !si || !sw) return geo;
  const nV = pos.count;
  const idx = Array.from(index.array as ArrayLike<number>);
  // weld by position
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const wid = new Int32Array(nV);
  const wpos: THREE.Vector3[] = [];
  const kmap = new Map<string, number>();
  for (let i = 0; i < nV; i++) {
    const k = key(i);
    let w = kmap.get(k);
    if (w === undefined) {
      w = wpos.length;
      kmap.set(k, w);
      wpos.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
    }
    wid[i] = w;
  }
  const nW = wpos.length;
  // welded edges: count faces per edge, and the opposite vertices
  const ek = (a: number, b: number) => (a < b ? a * nW + b : b * nW + a);
  const edgeOpp = new Map<number, number[]>();
  const nbr: Set<number>[] = Array.from({ length: nW }, () => new Set<number>());
  for (let f = 0; f < idx.length; f += 3) {
    const w = [wid[idx[f]], wid[idx[f + 1]], wid[idx[f + 2]]];
    for (let e = 0; e < 3; e++) {
      const a = w[e];
      const b = w[(e + 1) % 3];
      const c = w[(e + 2) % 3];
      if (a === b) continue;
      const k = ek(a, b);
      const o = edgeOpp.get(k) ?? [];
      o.push(c);
      edgeOpp.set(k, o);
      nbr[a].add(b);
      nbr[b].add(a);
    }
  }
  const isBoundaryEdge = (a: number, b: number) => (edgeOpp.get(ek(a, b))?.length ?? 0) !== 2;
  // new positions for the original (welded) vertices
  const newW: THREE.Vector3[] = wpos.map((p, v) => {
    const ns = [...nbr[v]];
    const bn = ns.filter((n) => isBoundaryEdge(v, n));
    if (bn.length >= 2) {
      // boundary rule
      return p.clone().multiplyScalar(0.75).addScaledVector(wpos[bn[0]], 0.125).addScaledVector(wpos[bn[1]], 0.125);
    }
    const n = ns.length;
    if (n < 3) return p.clone();
    const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
    const out = p.clone().multiplyScalar(1 - n * beta);
    for (const q of ns) out.addScaledVector(wpos[q], beta);
    return out;
  });
  // edge points (welded)
  const edgePos = new Map<number, THREE.Vector3>();
  const edgePoint = (a: number, b: number) => {
    const k = ek(a, b);
    let e = edgePos.get(k);
    if (e) return e;
    const opp = edgeOpp.get(k) ?? [];
    if (opp.length === 2) e = wpos[a].clone().add(wpos[b]).multiplyScalar(0.375).addScaledVector(wpos[opp[0]], 0.125).addScaledVector(wpos[opp[1]], 0.125);
    else e = wpos[a].clone().add(wpos[b]).multiplyScalar(0.5);
    edgePos.set(k, e);
    return e;
  };
  // build the new unwelded vertex arrays
  const P: number[] = [];
  const UV: number[] = [];
  const SI: number[] = [];
  const SW: number[] = [];
  const skinOf = (i: number) => {
    const m = new Map<number, number>();
    for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(i, c);
      if (w > 0) m.set(si.getComponent(i, c), w);
    }
    return m;
  };
  const pushSkin = (m: Map<number, number>) => {
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = top.reduce((s, [, w]) => s + w, 0) || 1;
    for (let c = 0; c < 4; c++) {
      SI.push(top[c]?.[0] ?? 0);
      SW.push((top[c]?.[1] ?? 0) / tot);
    }
  };
  for (let i = 0; i < nV; i++) {
    const p = newW[wid[i]];
    P.push(p.x, p.y, p.z);
    if (uv) UV.push(uv.getX(i), uv.getY(i));
    pushSkin(skinOf(i));
  }
  const mid = new Map<string, number>();
  const midOf = (i: number, j: number) => {
    const k = i < j ? `${i}_${j}` : `${j}_${i}`;
    let m = mid.get(k);
    if (m !== undefined) return m;
    const e = edgePoint(wid[i], wid[j]);
    m = P.length / 3;
    P.push(e.x, e.y, e.z);
    if (uv) UV.push((uv.getX(i) + uv.getX(j)) / 2, (uv.getY(i) + uv.getY(j)) / 2);
    const a = skinOf(i);
    for (const [jn, w] of skinOf(j)) a.set(jn, (a.get(jn) ?? 0) + w);
    pushSkin(a);
    mid.set(k, m);
    return m;
  };
  const I: number[] = [];
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f];
    const b = idx[f + 1];
    const c = idx[f + 2];
    const ab = midOf(a, b);
    const bc = midOf(b, c);
    const ca = midOf(c, a);
    I.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  out.setIndex(I);
  out.computeVertexNormals();
  smoothSeams(out);
  return out;
}

/**
 * where a uv lands on the mesh (bind space), on one side (sgn: the sign of x): the point, the outward surface normal and
 * the uv → mesh scale there (mesh units per uv unit). Null if no triangle on that side holds the uv.
 */
function uvPoint(g: THREE.BufferGeometry, u: number, v: number, sgn: number) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const index = g.getIndex();
  if (!index || !uv) return null;
  const I = index.array as ArrayLike<number>;
  const A = V(0, 0, 0);
  const B = V(0, 0, 0);
  const C = V(0, 0, 0);
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f];
    const b = I[f + 1];
    const c = I[f + 2];
    A.fromBufferAttribute(pos, a);
    B.fromBufferAttribute(pos, b);
    C.fromBufferAttribute(pos, c);
    if (Math.sign(A.x + B.x + C.x) !== sgn) continue;
    const ax = uv.getX(a);
    const ay = uv.getY(a);
    const bx = uv.getX(b) - ax;
    const by = uv.getY(b) - ay;
    const cx = uv.getX(c) - ax;
    const cy = uv.getY(c) - ay;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < 1e-12) continue;
    const px = u - ax;
    const py = v - ay;
    const wb = (px * cy - py * cx) / det;
    const wc = (bx * py - by * px) / det;
    const wa = 1 - wb - wc;
    if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
    const p = A.clone().multiplyScalar(wa).addScaledVector(B, wb).addScaledVector(C, wc);
    const e1 = B.clone().sub(A);
    const e2 = C.clone().sub(A);
    const n = e1.clone().cross(e2);
    const area3 = n.length() / 2;
    n.normalize();
    if (n.x * sgn < 0) n.negate();
    return { p, n, scale: Math.sqrt(area3 / (Math.abs(det) / 2)), tri: [a, b, c] as const, w: [wa, wb, wc] as const };
  }
  return null;
}

let eyeTex: THREE.Texture | null = null;
/** the bullfinch's eye in the sphere's own uv (its +y pole is the eye's centre): a black pupil, a dark chestnut iris with
 *  fine radial fibres, a darker limbal ring, black beyond (a songbird shows no white) */
function eyeTexture(): THREE.Texture | null {
  if (eyeTex) return eyeTex;
  if (typeof document === 'undefined') return null;
  const W = 256;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(W, H);
  // the cap that stands out of the socket spans the pole to about acos(-embed) from it
  const capRows = (Math.acos(-DOVE_EYE.embed) / Math.PI) * H;
  const [ir, ig, ib] = DOVE_EYE.irisRGB;
  for (let y = 0; y < H; y++) {
    const f = y / capRows; // 0 at the pupil's centre, 1 at the socket's edge
    for (let x = 0; x < W; x++) {
      const a = (x / W) * Math.PI * 2;
      const fib = 0.75 + 0.25 * Math.sin(a * 37 + Math.sin(a * 11) * 2) * Math.sin(a * 23 + 1.3);
      let r = 0.012;
      let gg = 0.009;
      let b = 0.008;
      if (f > DOVE_EYE.pupil && f < DOVE_EYE.ring) {
        const k = (f - DOVE_EYE.pupil) / (DOVE_EYE.ring - DOVE_EYE.pupil);
        const shade = fib * (0.75 + 0.5 * Math.sin(k * Math.PI)) * (1 - 0.35 * k);
        r = ir * shade;
        gg = ig * shade;
        b = ib * shade;
      }
      const i = (y * W + x) * 4;
      img.data[i] = Math.round(Math.min(1, r) * 255);
      img.data[i + 1] = Math.round(Math.min(1, gg) * 255);
      img.data[i + 2] = Math.round(Math.min(1, b) * 255);
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  eyeTex = new THREE.CanvasTexture(cv);
  eyeTex.colorSpace = THREE.SRGBColorSpace;
  eyeTex.anisotropy = 4;
  return eyeTex;
}

const padCache = new WeakMap<THREE.Texture, THREE.Texture>();
/**
 * the bullfinch's feather texture is cut out with alpha, and its transparent texels are white: filtering
 * at the cut-outs bled a white zigzag along the wing and breast edges. Copy each edge colour outward
 * into the transparent texels (edge padding) so the filter only ever mixes feather colours.
 */
function padTexture(src: THREE.Texture): THREE.Texture {
  const hit = padCache.get(src);
  if (hit) return hit;
  const img = src.image as CanvasImageSource & { width: number; height: number };
  if (!img || !img.width || typeof document === 'undefined') return src;
  const w = img.width;
  const h = img.height;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, w, h);
  const px = d.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = px[i * 4 + 3] >= 128 ? 1 : 0;
  for (let pass = 0; pass < PAD_PASSES; pass++) {
    const next = solid.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            const j = yy * w + xx;
            if (!solid[j]) continue;
            r += px[j * 4];
            g += px[j * 4 + 1];
            b += px[j * 4 + 2];
            n++;
          }
        }
        if (n) {
          px[i * 4] = r / n;
          px[i * 4 + 1] = g / n;
          px[i * 4 + 2] = b / n;
          next[i] = 1;
        }
      }
    }
    solid.set(next);
  }
  c.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = src.colorSpace;
  t.flipY = src.flipY;
  t.wrapS = src.wrapS;
  t.wrapT = src.wrapT;
  t.anisotropy = 8;
  t.needsUpdate = true;
  padCache.set(src, t);
  return t;
}

interface Rig {
  head?: THREE.Bone;
  beak?: THREE.Bone;
  jaw?: THREE.Bone;
  hips?: THREE.Bone;
  tail?: THREE.Bone;
  tailBase?: THREE.Bone;
  wingL: THREE.Bone[];
  wingR: THREE.Bone[];
  tipL?: THREE.Bone;
  tipR?: THREE.Bone;
  legs: THREE.Bone[];
  knees: THREE.Bone[];
  toes: THREE.Bone[];
  toeEnds: THREE.Bone[];
  ankles: THREE.Bone[];
  neck?: THREE.Bone;
  elbows: THREE.Bone[];
  wrists: THREE.Bone[];
  rest: Map<THREE.Bone, THREE.Quaternion>;
}

/**
 * A fill light that only the birds given it see (sweep 10 round 9, No. 06's festival crowd: the grand nest's glow on the
 * onlookers; a real light strong enough to reach them washes the heap and the slab). Light linking, as on a film set:
 * a point of light at `pos` (world) with colour times strength `col` (linear; black = off), a wrapped Lambert term
 * (`par.x`: 0 = Lambert, 1 = half-Lambert) and a soft distance falloff 1 / (1 + par.y d^2), added to the plumage's
 * direct diffuse light. The owner holds the uniform objects and sets them by film time.
 * OFF BY DEFAULT: a bird built without `fill` compiles the very program it compiled before (same shader text, same
 * cache key), so every other shot of the film is bit-identical.
 */
export interface BirdFill {
  pos: { value: THREE.Vector3 };
  col: { value: THREE.Color };
  par: { value: THREE.Vector2 };
}
export class Bird {
  /** false: the real sparrow model is in use */
  static TEMPORARY = false;
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly who: BirdWho;
  inst!: ModelInstance;
  private body = new THREE.Group();
  private pivot = new THREE.Group();
  private rig!: Rig;
  private rigId: RigId = 'bird';
  private clipNames: Record<string, string> = {};
  private seed = 1;
  private natLen = 1;
  private restP = new Map<THREE.Bone, THREE.Vector3>();
  /** wing bone rotations at the flight clip's most open moment */
  private extQ = new Map<THREE.Bone, THREE.Quaternion>();
  private restS = new Map<THREE.Bone, THREE.Vector3>();
  /** the bullfinch's eyes: each bead and the skinned triangle (corners, barycentric weights) under its painted eye */
  private skinEyes: { eye: THREE.Mesh; mesh: THREE.SkinnedMesh; tri: readonly [number, number, number]; w: readonly [number, number, number]; r: number }[] = [];
  /** the bullfinch's wing bend (WING_BEND): per skinned mesh, the body's axis in that mesh's space, set after each pose */
  private wingAxes: { mesh: THREE.SkinnedMesh; a: THREE.Vector3; b: THREE.Vector3; k: { value: number } }[] = [];
  /** how folded the wings are in the pose just made (1 grounded, 0 open in flight, between on lift-off and landing):
   *  the wing bend applies only to a folded wing */
  private foldK = 1;
  /** the belly fringe's band cut (FRINGE.cut) is on only while the bird lies ('lie', 'nuzzle': held whole shots, so it
   *  never switches mid-shot); sitting in the nest (intro E) the band closes the gap under the folded wing */
  private frCut = { value: 0 };
  /** close-up plumage (PLUME): 0 off; the section sets it for a whole shot (intro E) */
  private plume = { value: 0 };
  private plumeS = { value: 1 };
  set plumeK(k: number) {
    this.plume.value = k;
  }
  /** every bone back to its bind pose (bones a clip doesn't animate must not keep last frame's tweaks) */
  private resetBones() {
    for (const [b, q] of this.rig.rest) {
      b.quaternion.copy(q);
      const p = this.restP.get(b);
      if (p) b.position.copy(p);
      const s = this.restS.get(b);
      if (s) b.scale.copy(s);
    }
  }
  constructor(who: BirdWho, o: { env: THREE.Texture; model?: RigId; seed?: number; tint?: THREE.ColorRepresentation; sheen?: THREE.ColorRepresentation; fill?: BirdFill }) {
    this.who = who;
    this.rigId = o.model ?? 'dove';
    this.seed = o.seed ?? (who === 'him' ? 1 : who === 'her' ? 2 : who === 'elder' ? 3 : 4);
    this.group.add(this.body);
    this.body.add(this.pivot);
    this.ready = (async () => {
      const m = await loadModel(this.rigId);
      const inst = (this.inst = m.instance());
      const R = RIG[this.rigId];
      for (const [k, frag] of Object.entries(R.clip)) {
        const c = frag ? (m.clips.find((cl) => cl.name.endsWith(frag)) ?? m.clips[0]) : null;
        this.clipNames[k] = c ? c.name : '';
      }
      const B = (f: string) => boneLike(inst, f);
      const rest = new Map<THREE.Bone, THREE.Quaternion>();
      const restP = new Map<THREE.Bone, THREE.Vector3>();
      const restS = new Map<THREE.Bone, THREE.Vector3>();
      for (const b of inst.bones().values()) {
        rest.set(b, b.quaternion.clone());
        restP.set(b, b.position.clone());
        restS.set(b, b.scale.clone());
      }
      this.restP = restP;
      this.restS = restS;
      this.rig = {
        head: B(R.head),
        beak: B(R.beak),
        jaw: B(R.jaw),
        hips: B(R.hips),
        tail: B(R.tail),
        tailBase: B(R.tailBase),
        wingL: R.wingL.map(B).filter(Boolean) as THREE.Bone[],
        wingR: R.wingR.map(B).filter(Boolean) as THREE.Bone[],
        tipL: B(R.tipL),
        tipR: B(R.tipR),
        legs: R.legs.map(B).filter(Boolean) as THREE.Bone[],
        knees: R.knees.map(B).filter(Boolean) as THREE.Bone[],
        toes: R.toes.map(B).filter(Boolean) as THREE.Bone[],
        toeEnds: R.toeEnds.map(B).filter(Boolean) as THREE.Bone[],
        ankles: R.ankles.map(B).filter(Boolean) as THREE.Bone[],
        neck: R.neck ? B(R.neck) : undefined,
        elbows: R.elbows.map(B).filter(Boolean) as THREE.Bone[],
        wrists: R.wrists.map(B).filter(Boolean) as THREE.Bone[],
        rest,
      };
      if (!this.rig.head || !this.rig.beak) throw new Error(`bird model "${this.rigId}": head/beak bones not found (${[...inst.bones().keys()].slice(0, 16).join(', ')})`);
      // the model faces -z: turn it so the beak points along +z; measure its length in the standing clip
      this.pivot.add(inst.root);
      this.pivot.rotation.y = R.face < 0 ? Math.PI : 0;
      // the most open wing in the flight clip: 'point' unfolds the wing to this, then aims it
      {
        const fly = this.clipNames.fly;
        const clip = m.clips.find((c) => c.name === fly);
        let best = -1;
        let bestT = 0;
        const N = 24;
        for (let i = 0; i < N; i++) {
          const tt = ((clip?.duration ?? 1) * i) / N;
          inst.pose(fly, tt);
          this.pivot.updateMatrixWorld(true);
          const a = this.rig.tipL?.getWorldPosition(V(0, 0, 0));
          const b = this.rig.tipR?.getWorldPosition(V(0, 0, 0));
          const span = a && b ? Math.hypot(a.x - b.x, a.z - b.z) - Math.abs(a.y - b.y) * 0.0 - Math.abs((a.y + b.y) / 2 - this.rig.hips!.getWorldPosition(V(0, 0, 0)).y) * 0.6 : 0;
          if (span > best) {
            best = span;
            bestT = tt;
          }
        }
        inst.pose(fly, bestT);
        for (const bn of [...this.rig.wingL, ...this.rig.wingR, ...this.rig.elbows, ...this.rig.wrists]) this.extQ.set(bn, bn.quaternion.clone());
      }
      inst.pose(this.clipNames.look, 0);
      this.group.updateMatrixWorld(true);
      // measured in the bird group's own space (it may already sit under a moved or scaled parent)
      const loc = (o: THREE.Object3D) => this.group.worldToLocal(o.getWorldPosition(V(0, 0, 0)));
      const bw = loc(this.rig.beak!);
      const tw = loc(this.rig.tail ?? this.rig.hips!);
      this.natLen = Math.max(1e-4, bw.distanceTo(tw));
      const s = BIRD.length / this.natLen;
      this.pivot.scale.setScalar(s);
      this.group.updateMatrixWorld(true);
      // stand the feet on y = 0
      let minY = Infinity;
      for (const t of this.rig.toeEnds.length ? this.rig.toeEnds : this.rig.toes) minY = Math.min(minY, loc(t).y);
      if (!Number.isFinite(minY)) minY = 0;
      this.pivot.position.y = -minY + BIRD.length * 0.012;
      // plumage: the feather texture, smooth normals, a subtle alien sheen and thin-film shimmer
      const L = LOOK[who];
      const tint = new THREE.Color(o.tint ?? L.tint);
      if (who === 'flock') tint.offsetHSL((h1(this.seed * 3.1) - 0.5) * 0.04, (h1(this.seed * 5.3) - 0.5) * 0.1, (h1(this.seed * 7.9) - 0.5) * 0.12);
      eachMaterial(inst.root, (mat, mesh) => {
        const src = mat as THREE.MeshStandardMaterial;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && this.rigId === 'bird') {
          let g = mesh.geometry as THREE.BufferGeometry;
          for (let k = 0; k < SUBDIV; k++) g = subdivideSkinned(g);
          mesh.geometry = g;
          this.addEyes(mesh as THREE.SkinnedMesh, o.env);
          this.markBeak(mesh as THREE.SkinnedMesh);
        } else if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          // the bullfinch: Loop-subdivided once (shared per source geometry), smooth normals across its seams
          const src0 = mesh.geometry as THREE.BufferGeometry;
          let g = subCache.get(src0);
          if (!g) {
            g = src0;
            for (let k = 0; k < DOVE_SUBDIV; k++) g = subdivideSkinned(g);
            subCache.set(src0, g);
          }
          mesh.geometry = g;
          this.addEyes(mesh as THREE.SkinnedMesh, o.env);
          if (!g.boundingBox) g.computeBoundingBox();
          const ext = g.boundingBox!.getSize(new THREE.Vector3());
          this.plumeS.value = PLUME.cell / Math.max(ext.x, ext.y, ext.z, 1e-6);
        }
        // the bullfinch's folded wings shade round (WING_BEND): the wing weight per vertex, the body's axis per frame
        let wingAx: { mesh: THREE.SkinnedMesh; a: THREE.Vector3; b: THREE.Vector3; k: { value: number } } | null = null;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && this.rigId === 'dove' && WING_BEND.k > 0) {
          markWing(mesh as THREE.SkinnedMesh);
          wingAx = { mesh: mesh as THREE.SkinnedMesh, a: V(0, 0, 0), b: V(0, 1, 0), k: { value: WING_BEND.k } };
          this.wingAxes.push(wingAx);
        }
        const pm = new THREE.MeshPhysicalMaterial({
          map: src.map && src.transparent ? padTexture(src.map) : (src.map ?? null),
          color: tint,
          roughness: 0.78,
          metalness: 0,
          sheen: L.sheenK,
          sheenColor: new THREE.Color(o.sheen ?? L.sheen),
          sheenRoughness: 0.3,
          iridescence: L.irid,
          iridescenceIOR: 1.35,
          iridescenceThicknessRange: [180, 520],
          envMap: o.env,
          envMapIntensity: 0.08,
          specularIntensity: 0.35,
          side: THREE.DoubleSide,
          transparent: false,
          alphaTest: src.transparent ? 0.5 : 0,
        });
        // natural plumage first: the texture's pale breast becomes a warm buff grey (a sparrow's, not
        // bleached white) and its red-brown patches a soft chestnut; then a gentle per-bird hue shift
        const ds = L.desat;
        const remap = this.rigId === 'bird';
        // the shader text is the same for every bird; the values baked into it differ, so each look gets its own program
        pm.customProgramCacheKey = () => `cn-bird:${this.rigId}:${who}:${who === 'flock' ? this.seed % 2 : 0}:${ds}:${DBG_ALBEDO ? 1 : 0}:${DBG_UVMARK ?? ''}:${wingAx ? 1 : 0}${o.fill ? ':fill' : ''}`;
        // the linked fill (BirdFill): only birds built with it carry these lines (both rigs' branches call it)
        const fillPatch = (sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => {
          if (!o.fill) return;
          sh.uniforms.uCnFillPos = o.fill.pos;
          sh.uniforms.uCnFillCol = o.fill.col;
          sh.uniforms.uCnFillPar = o.fill.par;
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uCnFillPos, uCnFillCol; uniform vec2 uCnFillPar;')
            .replace(
              '#include <lights_fragment_end>',
              `#include <lights_fragment_end>
               {
                 vec3 cnFL = (viewMatrix * vec4(uCnFillPos, 1.0)).xyz + vViewPosition;
                 float cnFD = length(cnFL);
                 float cnFW = saturate((dot(normal, cnFL / max(cnFD, 1e-4)) + uCnFillPar.x) / (1.0 + uCnFillPar.x));
                 reflectedLight.directDiffuse += uCnFillCol * (cnFW / (1.0 + uCnFillPar.y * cnFD * cnFD)) * BRDF_Lambert(material.diffuseColor);
               }`,
            );
        };
        pm.onBeforeCompile = (sh) => {
          if (wingAx) {
            // the folded wing's normals bend toward the body's outward direction (radial from its axis), each card
            // face keeping its own side (after skinning: mesh space, as the axis uniforms are)
            sh.uniforms.uWingA = { value: wingAx.a };
            sh.uniforms.uWingB = { value: wingAx.b };
            sh.uniforms.uWingK = wingAx.k;
            sh.vertexShader = sh.vertexShader
              .replace('#include <common>', '#include <common>\nattribute float aWing; uniform vec3 uWingA, uWingB; uniform float uWingK;')
              .replace(
                '#include <defaultnormal_vertex>',
                `#ifdef USE_SKINNING
                 if (aWing > 0.001) {
                   vec3 skp = (skinMatrix * vec4(position, 1.0)).xyz;
                   vec3 ax = normalize(uWingB - uWingA);
                   vec3 r = skp - uWingA;
                   r -= dot(r, ax) * ax;
                   float rl = length(r);
                   if (rl > 1e-6) {
                     vec3 od = r / rl;
                     vec3 n0 = normalize(objectNormal);
                     float dn = dot(n0, od);
                     // where the card turns edge-on to the body's radial (the folded wing's lower lip) the side is
                     // ambiguous: fade the bend out there, so a vertex never jumps to the other face (pale patches)
                     objectNormal = normalize(mix(n0, od * sign(dn + 1e-6), aWing * uWingK * smoothstep(${WING_BEND.edge[0].toFixed(3)}, ${WING_BEND.edge[1].toFixed(3)}, abs(dn))));
                   }
                 }
                 #endif
                 #include <defaultnormal_vertex>`,
              );
          }
          if (!remap) {
            // the bullfinch: he keeps the male's orange-red breast; she has the female's soft grey-buff
            // breast (real dimorphism: his warmer, hers cooler)
            const fem = who === 'her' || who === 'elder' || (who === 'flock' && this.seed % 2 === 1) ? 1 : 0;
            sh.uniforms.uFrCut = this.frCut;
            sh.uniforms.uPlume = this.plume;
            sh.uniforms.uPlumeS = this.plumeS;
            sh.vertexShader = sh.vertexShader
              .replace('#include <common>', '#include <common>\nvarying vec3 vCnRest; uniform float uPlume;')
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                 vCnRest = position;
                 // close-up plumage (PLUME.tailX): the fanned tail's cards (rest z under tailZ) close toward the midline
                 // and (tailY) its feathers, each a card at its own height in the model's cupped fan, flatten onto the
                 // fan's mid surface, so they overlap into one closed tail instead of a comb of separate edge-on lines
                 if (uPlume > 0.0) {
                   float tk = uPlume * smoothstep(${PLUME.tailZ[0].toFixed(3)}, ${PLUME.tailZ[1].toFixed(3)}, position.z);
                   transformed.x *= mix(1.0, ${PLUME.tailX.toFixed(3)}, tk);
                   transformed.y = mix(transformed.y, ${PLUME.tailMid[0].toFixed(3)} + (position.z - ${PLUME.tailMid[1].toFixed(3)}) * ${PLUME.tailMid[2].toFixed(3)}, tk * ${PLUME.tailY.toFixed(3)});
                 }`,
              );
            sh.fragmentShader = sh.fragmentShader.replace(
              '#include <common>',
              `#include <common>
               uniform float uPlume, uPlumeS; varying vec3 vCnRest;
               vec3 cnH3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`,
            );
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFrCut;').replace(
              '#include <map_fragment>',
              `#include <map_fragment>
               float cnFr = 0.0;
               float cnPlu = 0.0, cnPluF = 0.0, cnBel = 0.0; vec3 cnPluH = vec3(0.5);
               {
                 vec3 c = diffuseColor.rgb;
                 float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
                 float orange = smoothstep(0.08, 0.25, c.r - c.b) * smoothstep(0.03, 0.12, c.r - c.g);
                 c = mix(c, lum * vec3(${FEMALE.join(', ')}), orange * ${fem.toFixed(1)});
                 diffuseColor.rgb = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), ${ds.toFixed(3)});
                 // the belly fringe (the model's lower feather fan): a bright white scalloped hem under the breast at close
                 // range, like a doily (235.4). Toned to a soft grey under the belly and its scallops trimmed back
                 float fr = step(${FRINGE.box[0].toFixed(3)}, vMapUv.x) * step(vMapUv.x, ${FRINGE.box[2].toFixed(3)}) * step(${FRINGE.box[1].toFixed(3)}, vMapUv.y) * step(vMapUv.y, ${FRINGE.box[3].toFixed(3)});
                 float fl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                 diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(fl), vec3(${FRINGE.cap.toFixed(3)})) * ${FRINGE.gain.toFixed(3)} * vec3(1.0, 0.97, 0.93), fr * ${FRINGE.k.toFixed(3)});
                 diffuseColor.a = mix(diffuseColor.a, smoothstep(${FRINGE.trim[0].toFixed(3)}, ${FRINGE.trim[1].toFixed(3)}, diffuseColor.a), fr);
                 cnFr = fr;
                 if (fr * uFrCut * step(${FRINGE.cutV[0].toFixed(3)}, vMapUv.y) * step(vMapUv.y, ${FRINGE.cutV[1].toFixed(3)}) > 0.5) discard;
                 if (uPlume > 0.0) {
                   // close-up plumage (PLUME): the dark feather fan that hung under a sitting bird's belly (uv box
                   // PLUME.belly) toward the belly's soft grey-buff
                   float onBelly = step(${PLUME.belly[0].toFixed(3)}, vMapUv.x) * step(vMapUv.x, ${PLUME.belly[2].toFixed(3)}) * step(${PLUME.belly[1].toFixed(3)}, vMapUv.y) * step(vMapUv.y, ${PLUME.belly[3].toFixed(3)});
                   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${PLUME.bellyRGB.join(', ')}), onBelly * uPlume);
                   if (onBelly * uPlume * ${PLUME.bellyCut.toFixed(3)} > 0.5) discard;
                   cnBel = onBelly * uPlume;
                   // feathers: rest-space cells, longer along the body (the model's z: head +z, tail -z), each lighter
                   // toward its tailward tip with a soft shadow line under that tip, and a value of its own
                   vec3 q = vCnRest * uPlumeS * vec3(1.0, 1.0, ${PLUME.long.toFixed(3)});
                   vec3 ip = floor(q), fp = fract(q);
                   float f1 = 8.0, f2 = 8.0; vec3 cid = vec3(0.0), cr = vec3(0.0);
                   for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
                     vec3 gq = vec3(float(x), float(y), float(z));
                     vec3 rq = gq + cnH3(ip + gq) - fp;
                     float dq = dot(rq, rq);
                     if (dq < f1) { f2 = f1; f1 = dq; cid = ip + gq; cr = rq; } else if (dq < f2) f2 = dq;
                   }
                   // cr: the feather's centre from the fragment; cr.z > 0 = the fragment lies tailward of it (its tip)
                   float tip = clamp(cr.z * 1.6, -1.0, 1.0);
                   float crease = (1.0 - smoothstep(0.0, ${PLUME.soft.toFixed(3)}, sqrt(f2) - sqrt(f1))) * smoothstep(0.0, 0.5, tip);
                   vec3 hq = cnH3(cid + 17.0);
                   float onFan = step(${PLUME.fan[0].toFixed(3)}, vMapUv.x) * step(vMapUv.x, ${PLUME.fan[2].toFixed(3)}) * step(${PLUME.fan[1].toFixed(3)}, vMapUv.y) * step(vMapUv.y, ${PLUME.fan[3].toFixed(3)});
                   cnPlu = uPlume * (1.0 - onFan * (1.0 - onBelly)) * (1.0 - fr);
                   cnPluH = hq;
                   cnPluF = sqrt(f1);
                   diffuseColor.rgb *= mix(1.0, (1.0 - ${PLUME.crease.toFixed(3)} * crease) * (1.0 + ${PLUME.grad.toFixed(3)} * tip) * (1.0 + ${PLUME.vary.toFixed(3)} * (hq.x * 2.0 - 1.0)), cnPlu);
                 }
                 // the painted iris (a cartoon orange ring, twice a real eye's size) goes to the black of the face mask
                 // round the wet bead that is the eye
                 float de = distance(vMapUv, vec2(${DOVE_EYE.uv[0].toFixed(4)}, ${DOVE_EYE.uv[1].toFixed(4)}));
                 float er = ${(DOVE_EYE.iris * DOVE_EYE.surround).toFixed(4)};
                 diffuseColor.rgb = mix(vec3(0.016, 0.014, 0.014), diffuseColor.rgb, smoothstep(er * 0.8, er * 1.15, de));
               }`,
            );
            // the fringe's cards seen edge-on caught a grazing specular and sheen glint whatever their albedo: a pale ragged
            // hem under both bellies (235.6). Its specular, sheen and thin film go (× 1 - spec)
            // close-up plumage (PLUME): each feather tilts its normal a little; edge-on, the outline takes feather bites
            sh.fragmentShader = sh.fragmentShader.replace(
              '#include <normal_fragment_maps>',
              `#include <normal_fragment_maps>
               // the belly fan's cards hang edge-on to the nest below, a cool grey flap under the lit belly: their normals
               // turn down toward it (bellyDown), so the nest's light warms them as it warms the belly above
               if (cnBel > 0.0) normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz), ${PLUME.bellyDown.toFixed(3)} * cnBel));
               if (cnPlu > 0.0) {
                 float ndv = abs(dot(normal, normalize(vViewPosition)));
                 float rimK = 1.0 - smoothstep(${PLUME.rim[0].toFixed(3)}, ${PLUME.rim[1].toFixed(3)}, ndv);
                 if (cnPluF * rimK * cnPlu > ${PLUME.bite.toFixed(3)}) discard;
                 vec3 tq = cnPluH * 2.0 - 1.0;
                 normal = normalize(normal + ${PLUME.tilt.toFixed(3)} * cnPlu * (tq - dot(tq, normal) * normal));
               }`,
            );
            sh.fragmentShader = sh.fragmentShader.replace(
              '#include <lights_physical_fragment>',
              `#include <lights_physical_fragment>
               {
                 float ks = 1.0 - cnFr * ${FRINGE.spec.toFixed(3)};
                 material.specularF90 *= ks;
                 material.specularColor *= ks;
                 material.specularColorBlended *= ks;
                 #ifdef USE_SHEEN
                 material.sheenColor *= ks;
                 #endif
                 #ifdef USE_IRIDESCENCE
                 material.iridescence *= ks;
                 #endif
               }`,
            );
            if (DBG_UVMARK) {
              const cols = ['1.0, 0.0, 0.0', '0.0, 1.0, 0.0', '0.0, 0.3, 1.0', '1.0, 1.0, 0.0'];
              DBG_UVMARK.split(';').forEach((box, j) => {
                const [u0, v0, u1, v1] = box.split(',').map((x) => Number(x).toFixed(4));
                sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n if (vMapUv.x > ${u0} && vMapUv.x < ${u1} && vMapUv.y > ${v0} && vMapUv.y < ${v1}) diffuseColor.rgb = vec3(${cols[j % 4]});`);
              });
            }
            fillPatch(sh);
            return;
          }
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aBeak; varying float vBeak;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeak = aBeak;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBeak;').replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             {
               // the texture is a photo-projected sparrow whose breast is near-white and whose speckles run
               // red; under moonlight that bleaches and reads as smears. Remap: pale → warm buff at a natural
               // mid albedo, reddish → dark chestnut-brown streaks; the brown back is kept as is.
               vec3 c = diffuseColor.rgb;
               float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
               float redK = smoothstep(0.012, 0.06, c.r - max(c.g, c.b)) * ${PLUMAGE.chestnut.toFixed(3)};
               float paleK = smoothstep(0.015, 0.2, lum) * ${PLUMAGE.buff.toFixed(3)} * (1.0 - redK);
               vec3 buff = vec3(${PLUMAGE.buffRGB.join(', ')}) * (0.45 + 1.1*sqrt(lum));
               c = mix(c, buff, paleK);
               c = mix(c, vec3(${PLUMAGE.streakRGB.join(', ')}) * (0.8 + 0.6*lum), redK);
               lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
               diffuseColor.rgb = mix(c, vec3(lum), ${ds.toFixed(3)}) * ${PLUMAGE.gain.toFixed(3)};
               // the bill: a smooth horn colour, darker toward the tip
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${BEAK.horn.join(', ')}) * (1.0 - 0.35*smoothstep(0.6, 1.0, vBeak)), clamp(vBeak, 0.0, 1.0));
             }`,
          );
          // look-dev only: ?cnbirddbg=1 shows the plumage albedo unlit
          fillPatch(sh);
          if (DBG_ALBEDO) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor = vec4(diffuseColor.rgb * 0.5, 1.0);');
        };
        return pm;
      });
    })();
  }

  /**
   * mark the beak's vertices (an `aBeak` 0..1 attribute) by where they sit along the head → bill-tip
   * axis in the bind pose, so the shader can give the beak its own horn colour (the texture's beak is
   * near-black, which from below reads as an open mouth)
   */
  private markBeak(mesh: THREE.SkinnedMesh) {
    const g = mesh.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const sk = mesh.skeleton;
    const at = (b?: THREE.Bone) => {
      const i = b ? sk.bones.indexOf(b) : -1;
      if (i < 0) return null;
      // the bone's origin in the mesh's bind space
      return new THREE.Vector3().applyMatrix4(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()).applyMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
    };
    const head = at(this.rig.head);
    const tip = at(this.rig.beak);
    const a = new Float32Array(pos.count);
    if (head && tip) {
      const ax = tip.clone().sub(head);
      const L = ax.length();
      ax.normalize();
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).sub(head);
        const along = v.dot(ax) / L;
        const radial = v.clone().addScaledVector(ax, -v.dot(ax)).length() / L;
        // ahead of the face, inside the bill's taper
        a[i] = smooth((along - BEAK.start) / 0.08) * (1 - smooth((radial - BEAK.radius * (1.15 - along)) / 0.06));
      }
    }
    g.setAttribute('aBeak', new THREE.BufferAttribute(a, 1));
  }

  /** wet eyes: glossy dark spheres set into the sockets (found by the eye's spot in the feather texture) */
  private addEyes(mesh: THREE.SkinnedMesh, env: THREE.Texture) {
    const EYE = EYES[this.rigId];
    const g = mesh.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const head = this.rig.head;
    if (!uv || !head) return;
    const bi = mesh.skeleton.bones.indexOf(head);
    if (bi < 0) return;
    const toBone = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[bi], mesh.bindMatrix);
    const unit = new THREE.Vector3(1, 0, 0).applyMatrix4(toBone).sub(new THREE.Vector3(0, 0, 0).applyMatrix4(toBone)).length();
    const dove = this.rigId === 'dove';
    const mat = dove
      ? new THREE.MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.35, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 0.05 })
      : new THREE.MeshPhysicalMaterial({ color: '#050302', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 0.12 });
    for (const sgn of [1, -1]) {
      let local: THREE.Vector3 | null = null;
      const er = EYE.r * unit;
      const hit = dove ? uvPoint(g, DOVE_EYE.uv[0], DOVE_EYE.uv[1], sgn) : null;
      if (hit) {
        // the bead rides the skin: placed after every pose from its triangle's skinned corners (placeEyes)
        const r = (DOVE_EYE.iris * DOVE_EYE.disc * hit.scale) / Math.sqrt(1 - DOVE_EYE.embed * DOVE_EYE.embed);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), mat);
        eye.castShadow = false;
        this.group.add(eye);
        this.skinEyes.push({ eye, mesh, tri: hit.tri, w: hit.w, r });
        const dot = new THREE.Mesh(CATCH_GEO, CATCH_MAT);
        dot.castShadow = false;
        dot.frustumCulled = false;
        // placed per render (below); until then a speck at the eye, so contact checks never see a unit sphere
        dot.scale.setScalar(1e-5);
        eye.add(dot);
        const c = new THREE.Vector3();
        const n = new THREE.Vector3();
        const sc = new THREE.Vector3();
        dot.onBeforeRender = (_r, _s, cam) => {
          eye.getWorldPosition(c);
          eye.matrixWorld.decompose(n, new THREE.Quaternion(), sc);
          const erw = r * sc.x;
          n.copy(cam.position).sub(c).normalize().add(SKY.moonA).normalize();
          c.addScaledVector(n, erw * 0.97);
          dot.matrixWorld.makeScale(erw * EYE.catch * 0.6, erw * EYE.catch * 0.6, erw * EYE.catch * 0.6).setPosition(c);
        };
        continue;
      }
      {
        const acc = new THREE.Vector3();
        let wsum = 0;
        for (let i = 0; i < pos.count; i++) {
          if (Math.sign(pos.getX(i)) !== sgn) continue;
          const d = Math.hypot(uv.getX(i) - EYE.uv[0], uv.getY(i) - EYE.uv[1]);
          if (d > 0.025) continue;
          const w = 1 / (d + 0.003);
          acc.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).multiplyScalar(w));
          wsum += w;
        }
        if (!wsum) continue;
        acc.multiplyScalar(1 / wsum);
        acc.x += sgn * EYE.out;
        local = acc.clone().applyMatrix4(toBone);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 20), mat);
      eye.position.copy(local);
      eye.castShadow = false;
      head.add(eye);
      // the moon's catch-light: a tiny bright dot exactly where the big moon reflects in the eye
      // (placed per render from the camera, so the face always feels alive)
      const dot = new THREE.Mesh(CATCH_GEO, CATCH_MAT);
      dot.castShadow = false;
      dot.frustumCulled = false;
      const c = new THREE.Vector3();
      const n = new THREE.Vector3();
      const sc = new THREE.Vector3();
      dot.onBeforeRender = (_r, _s, cam) => {
        eye.getWorldPosition(c);
        eye.matrixWorld.decompose(n, new THREE.Quaternion(), sc);
        const erw = er * sc.x;
        n.copy(cam.position).sub(c).normalize().add(SKY.moonA).normalize();
        c.addScaledVector(n, erw * 0.95);
        dot.matrixWorld.makeScale(erw * EYE.catch, erw * EYE.catch, erw * EYE.catch).setPosition(c);
      };
      head.add(dot);
    }
  }

  // ---------------------------------------------------------------- bone helpers (axis-agnostic)
  /** rotate a bone about an axis given in the BIRD's frame (x right wing, y up, z beak-forward) */
  private turn(b: THREE.Bone | undefined, axis: THREE.Vector3, ang: number) {
    if (!b || !ang) return;
    const parent = b.parent!;
    parent.updateMatrixWorld(true);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const gq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const ax = axis.clone().applyQuaternion(gq).normalize();
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    // local' = pq^-1 * rw * pq * local
    const l = pq.clone().invert().multiply(rw).multiply(pq).multiply(b.quaternion);
    b.quaternion.copy(l);
    b.updateMatrixWorld(true);
  }
  /** rotate bone b (world) so the direction from `from` bone to `to` bone swings toward world dir `want` by k */
  private aimChain(b: THREE.Bone | undefined, from: THREE.Object3D | undefined, to: THREE.Object3D | undefined, want: THREE.Vector3, k: number, maxAng = Math.PI) {
    if (!b || !from || !to || k <= 0) return;
    this.group.updateMatrixWorld(true);
    const a = from.getWorldPosition(V(0, 0, 0));
    const c = to.getWorldPosition(V(0, 0, 0));
    const cur = c.sub(a).normalize();
    const w = want.clone().normalize();
    let ang = Math.acos(Math.max(-1, Math.min(1, cur.dot(w))));
    if (ang < 1e-4) return;
    ang = Math.min(ang, maxAng) * k;
    const ax = cur.clone().cross(w).normalize();
    const parent = b.parent!;
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    b.quaternion.copy(pq.clone().invert().multiply(rw).multiply(pq).multiply(b.quaternion));
    b.updateMatrixWorld(true);
  }
  /**
   * fold a wing back along the body (the model's own clips keep the wings half spread): swing the
   * shoulder so the wing points to the tail, roll its surface flat against the flank, shorten it a little
   */
  private foldWing(side: 'L' | 'R', k: number, roll = FOLD.roll, len = FOLD.len) {
    if (k <= 0) return;
    const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
    const tip = side === 'L' ? this.rig.tipL : this.rig.tipR;
    const sh = bones[0];
    if (!sh || !tip) return;
    const gq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const F = V(0, 0, 1).applyQuaternion(gq);
    const U = V(0, 1, 0).applyQuaternion(gq);
    const R = V(1, 0, 0).applyQuaternion(gq);
    // the model's left wing is on the bird's left: with the beak along +z, that's +x
    const sg = side === 'L' ? 1 : -1;
    const want = F.clone().multiplyScalar(-FOLD.back).addScaledVector(U, FOLD.down).addScaledVector(R, sg * FOLD.out).normalize();
    this.aimChain(sh, sh, tip, want, k);
    // roll about the wing's own axis so its feathers lie against the flank
    const a = sh.getWorldPosition(V(0, 0, 0));
    const ax = tip.getWorldPosition(V(0, 0, 0)).sub(a).normalize();
    const pq = sh.parent!.getWorldQuaternion(new THREE.Quaternion());
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, sg * roll * k);
    sh.quaternion.copy(pq.clone().invert().multiply(rw).multiply(pq).multiply(sh.quaternion));
    const base = this.restS.get(sh);
    if (base) sh.scale.copy(base).multiplyScalar(1 - (1 - len) * k);
    // the forearm and hand tuck in a little
    this.turn(bones[1], U, sg * FOLD.elbow * k);
    sh.updateMatrixWorld(true);
  }
  /** unfold one wing from its folded pose to the open flight pose (k), then swing it to point along `aim` */
  private pointWing(side: 'L' | 'R', k: number, aim?: THREE.Vector3Like) {
    if (k <= 0) return;
    const i = side === 'L' ? 0 : 1;
    const chain = [...(side === 'L' ? this.rig.wingL : this.rig.wingR), this.rig.elbows[i], this.rig.wrists[i]];
    const seen = new Set<THREE.Bone>();
    for (const b of chain) {
      if (!b || seen.has(b)) continue;
      seen.add(b);
      const q = this.extQ.get(b);
      if (q) b.quaternion.slerp(q, k);
    }
    this.group.updateMatrixWorld(true);
    const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
    const tip = side === 'L' ? this.rig.tipL : this.rig.tipR;
    if (aim) this.aimChain(bones[0], bones[0], tip, V(aim.x, aim.y, aim.z), k, POINT_MAX_TURN);
  }
  private restWing(side: 'L' | 'R', k: number) {
    const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
    for (const b of bones) {
      const r = this.rig.rest.get(b);
      if (r) b.quaternion.slerp(r, k);
    }
  }

  /**
   * the dove (bullfinch) has only a flight clip: every grounded pose is built here from its bind pose.
   * Body tilted nose-up on bent legs with the toes on the ground, wings folded along the back (humerus
   * back, forearm forward, hand back), tail closed; 'sit'/'nuzzle'/'lie' settle lower.
   */
  private perch(act: BirdAction, p: BirdPose) {
    const D = DOVE;
    const low = act === 'sit' || act === 'nuzzle' ? 1 : act === 'lie' ? 1 : 0;
    const toward = (p.side ?? 'R') === 'L' ? -1 : 1;
    const tilt = act === 'lie' ? D.lieTilt : low ? D.sitTilt : D.tilt;
    this.body.rotation.set(-tilt, 0, act === 'lie' ? toward * D.lean * (p.wing ?? 0.6) : 0);
    this.group.updateMatrixWorld(true);
    const gq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const yq = this.group.getWorldQuaternion(new THREE.Quaternion());
    const Fh = V(0, 0, 1).applyQuaternion(yq); // horizontal forward
    const Yw = V(0, 1, 0);
    const Fb = V(0, 0, 1).applyQuaternion(gq);
    const Ub = V(0, 1, 0).applyQuaternion(gq);
    const Lb = V(1, 0, 0).applyQuaternion(gq); // the bird's left
    const legK = low ? D.sitLeg : 1;
    // legs: thigh down-forward, shin down-back, toes forward along the ground
    for (let i = 0; i < this.rig.legs.length; i++) {
      const hip = this.rig.legs[i];
      const knee = this.rig.knees[i];
      const ankle = this.rig.ankles[i];
      const toe = this.rig.toes[i];
      const end = this.rig.toeEnds[i];
      const sg = i === 0 ? 1 : -1;
      const side = Lb.clone().multiplyScalar(sg);
      this.aimChain(hip, hip, knee, Yw.clone().multiplyScalar(-1).addScaledVector(Fh, D.thigh * legK).addScaledVector(side, 0.12), 1);
      this.aimChain(knee, knee, ankle, Yw.clone().multiplyScalar(-1).addScaledVector(Fh, -D.shin * legK).addScaledVector(side, 0.05), 1);
      if (toe && end) this.aimChain(toe, toe, end, Fh.clone().addScaledVector(Yw, -0.12), 1);
    }
    // wings folded along the back
    const fold = (sideKey: 'L' | 'R', k: number) => {
      if (k <= 0) return;
      const i = sideKey === 'L' ? 0 : 1;
      const sg = sideKey === 'L' ? 1 : -1;
      const out = Lb.clone().multiplyScalar(sg);
      const bones = sideKey === 'L' ? this.rig.wingL : this.rig.wingR;
      const tip = sideKey === 'L' ? this.rig.tipL : this.rig.tipR;
      const sh = bones[0];
      const el = this.rig.elbows[i];
      const wr = this.rig.wrists[i];
      const rollAbout = (b: THREE.Bone | undefined, child: THREE.Object3D | undefined, ang: number) => {
        if (!b || !child || !ang) return;
        const a = b.getWorldPosition(V(0, 0, 0));
        const ax = child.getWorldPosition(V(0, 0, 0)).sub(a).normalize();
        const pq = b.parent!.getWorldQuaternion(new THREE.Quaternion());
        const rs = sideKey === 'R' ? D.rSign : 1;
        const rw = new THREE.Quaternion().setFromAxisAngle(ax, sg * rs * ang * k);
        b.quaternion.copy(pq.clone().invert().multiply(rw).multiply(pq).multiply(b.quaternion));
        b.updateMatrixWorld(true);
      };
      this.aimChain(sh, sh, el, Fb.clone().multiplyScalar(-D.hum[0]).addScaledVector(Ub, D.hum[1]).addScaledVector(out, D.hum[2]), k);
      rollAbout(sh, el, sideKey === 'R' ? -D.rollHumR : D.rollHum);
      const tk = clamp01(p.tuck ?? 0);
      const foreA = sideKey === 'R' ? (low ? D.lowForeR : D.foreR) : low ? (act === 'sit' ? D.sitFore : D.lowFore) : tk > 0 ? D.fore.map((x, i) => lerp(x, D.tuckFore[i], tk)) : D.fore;
      this.aimChain(el, el, wr, Fb.clone().multiplyScalar(foreA[0]).addScaledVector(Ub, foreA[1]).addScaledVector(out, foreA[2]), k);
      rollAbout(el, wr, D.rollFore);
      const hand = sideKey === 'R' ? (low ? D.lowHandR : D.handR) : low ? D.lowHand : D.hand;
      this.aimChain(wr, wr, tip, Fb.clone().multiplyScalar(-hand[0]).addScaledVector(Ub, hand[1]).addScaledVector(out, hand[2]), k);
      rollAbout(wr, tip, sideKey === 'R' ? -(act === 'lie' || act === 'nuzzle' ? D.lieRollR : low ? D.lowRollR : D.rollR) : low ? D.lowRoll : D.roll);
    };
    fold('L', 1);
    fold('R', 1);
    // ground the toes (or, settled, the belly) on y = 0
    this.group.updateMatrixWorld(true);
    let minY = Infinity;
    for (const e of this.rig.toeEnds) minY = Math.min(minY, this.group.worldToLocal(e.getWorldPosition(V(0, 0, 0))).y);
    if (Number.isFinite(minY)) this.body.position.y -= minY - BIRD.length * 0.01;
    if (low) this.body.position.y -= BIRD.length * (act === 'lie' ? D.lieSink : D.sitSink);
    // settled: the legs fold away into the belly feathers (after the grounding, so the settled height is unchanged)
    if (low && act !== 'lie' && D.sitTuck < 1) for (const k of this.rig.knees) k.scale.multiplyScalar(D.sitTuck);
    this.group.updateMatrixWorld(true);
  }

  pose(p: BirdPose) {
    if (!this.inst) return;
    const t = p.t;
    const act = p.action ?? 'idle';
    const u = clamp01(p.u ?? 0);
    const C = this.clipNames;
    const sd = this.seed;
    // ---- placement
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(0, p.yaw ?? 0, 0);
    this.group.scale.setScalar(p.scale ?? 1);
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    const Lb = BIRD.length;
    // ---- the clip under the pose ('' = no clip: the bind pose)
    this.resetBones();
    const inst = this.inst;
    const P0 = (c: string, time: number, o?: { loop?: boolean }) => {
      if (c) inst.pose(c, time, o);
    };
    const idleT = t * 0.8 + sd * 1.37;
    switch (act) {
      case 'peck':
        // u: 0 head up → 0.5 beak at its lowest → 1 back up (the sparrow's Bite clip; the dove by bone)
        P0(C.peck, p.clipT ?? (u < 0.5 ? lerp(PECK_CLIP.up, PECK_CLIP.low, smooth(u / 0.5)) : lerp(PECK_CLIP.low, PECK_CLIP.end, (u - 0.5) / 0.5)), { loop: false });
        break;
      case 'shake':
        P0(C.shake, p.clipT ?? u * 0.958, { loop: false });
        break;
      case 'fly':
        P0(C.fly, p.clipT ?? t * (p.flap ?? 1) + sd * 0.31);
        break;
      case 'glide':
        P0(C.fly, p.clipT ?? 0.18);
        break;
      case 'liftoff': {
        // crouch + jump (first 40%), then wingbeats
        if (u < 0.4) P0(C.jump, (u / 0.4) * 0.625, { loop: false });
        else if (C.jump) inst.blend([[C.jump, 0.625, 1 - smooth((u - 0.4) / 0.2)], [C.fly, (u - 0.4) * 2.2 + t * 0.2, smooth((u - 0.4) / 0.2)]]);
        else P0(C.fly, (u - 0.4) * 2.2 + t * 0.2);
        break;
      }
      case 'land': {
        // braking wingbeats, then folding to the standing idle
        if (u < 0.65) P0(C.fly, p.clipT ?? t * 1.3 + sd);
        else if (C.look) inst.blend([[C.fly, t * 1.3 + sd, 1 - smooth((u - 0.65) / 0.3)], [C.look, idleT, smooth((u - 0.65) / 0.3)]]);
        else if (u < 0.8) P0(C.fly, t * 1.3 + sd);
        break;
      }
      default:
        P0(C.look, p.clipT ?? idleT);
    }
    // the beak is CLOSED in every pose (clips included) unless the caller opens it with `beak`
    for (const b of [this.rig.jaw, this.rig.beak]) {
      const r = b && this.rig.rest.get(b);
      if (b && r) b.quaternion.copy(r);
    }
    const J = JAWS[this.rigId];
    const beakOpen = clamp01(p.beak ?? 0);
    this.group.updateMatrixWorld(true);
    const X = V(1, 0, 0);
    const Y = V(0, 1, 0);
    const Z = V(0, 0, 1);
    const breathe = (p.breathe ?? 1) * Math.sin(t * 2.6 + sd);
    // grounded birds keep their wings folded (the clips hold them half open)
    const grounded = act === 'idle' || act === 'peck' || act === 'carry' || act === 'sit' || act === 'nuzzle' || act === 'point' || act === 'lie';
    if (grounded && this.rig.tailBase) {
      // a resting songbird closes its tail (the model holds it fanned)
      const base = this.restS.get(this.rig.tailBase);
      if (base) this.rig.tailBase.scale.copy(base).multiplyScalar(TAIL_REST);
      // close-up plumage (PLUME.tail): the fanned tail's cards close into one wedge
      if (base && this.plume.value > 0) {
        this.rig.tailBase.scale.multiply(V(...(PLUME.tail as [number, number, number])));
        // and the tail lifts a little (the tail base's local axes: x along it), so its top shows to a camera above
        const pt = PLUME.tailPitch as [number, number, number];
        this.rig.tailBase.rotateX(pt[0] * this.plume.value).rotateY(pt[1] * this.plume.value).rotateZ(pt[2] * this.plume.value);
      }
    }
    const dove = this.rigId === 'dove';
    this.foldK = act === 'point' ? 0 : grounded ? 1 : act === 'land' ? smooth((u - 0.7) / 0.3) : act === 'liftoff' ? 1 - smooth(u / 0.35) : 0;
    this.frCut.value = act === 'lie' || act === 'nuzzle' ? FRINGE.cut : 0;
    if (dove && grounded && !NOFOLD) this.perch(act, p);
    else if (grounded && !NOFOLD) {
      const wingK = 1;
      this.foldWing('L', wingK);
      this.foldWing('R', wingK);
    } else if (act === 'land') this.foldWing('L', smooth((u - 0.7) / 0.3)), this.foldWing('R', smooth((u - 0.7) / 0.3));
    else if (act === 'liftoff') this.foldWing('L', 1 - smooth(u / 0.35)), this.foldWing('R', 1 - smooth(u / 0.35));
    else if (act === 'shake') {
      const k = 1 - Math.sin(Math.PI * u) * 0.8;
      this.foldWing('L', k);
      this.foldWing('R', k);
    }
    // ---- action-specific body + bones (the dove's grounded poses are all in perch())
    if (dove && grounded && act !== 'point' && act !== 'carry' && act !== 'lie') {
      // nothing more
    } else if (dove && act === 'lie') {
      this.turn(this.rig.head, X, -LIE.chin);
    } else if (act === 'sit' || act === 'nuzzle') {
      // settled low: legs folded under the belly feathers
      this.body.position.y = -Lb * 0.12;
      for (const l of this.rig.legs) this.turn(l, X, 0.9);
      for (const k of this.rig.knees) this.turn(k, X, -1.2);
      this.turn(this.rig.hips, X, 0.04 * breathe * 0.2);
    } else if (act === 'lie') {
      // lying in the grass the way a bird lies: settled low on its belly, chest raised, head tipped back to
      // the stars (a songbird on its back reads as dead: never). `look` aims the gaze (default: straight up)
      // sunk into the grass, leaning a little toward the other bird (the side its reaching wing is on)
      const toward = (p.side ?? 'R') === 'L' ? -1 : 1;
      this.body.rotation.set(-LIE.recline, 0, toward * LIE.lean * (p.wing ?? 0.6));
      this.body.position.set(-toward * Lb * 0.04, -Lb * LIE.lift, -Lb * LIE.back);
      for (const l of this.rig.legs) this.turn(l, X, LIE.leg);
      for (const k of this.rig.knees) this.turn(k, X, -LIE.knee);
      this.turn(this.rig.head, X, -LIE.chin);
      // a soft head tilt toward the other bird
      this.turn(this.rig.head, Z, toward * 0.18);
      // the inner wing reaches out a little toward the other bird (wings just touching)
      if (p.wing) {
        const sd2 = p.side ?? 'R';
        this.foldWing(sd2, 1 - 0.18 * smooth(p.wing), FOLD.roll, 0.45);
      }
    } else if (act === 'carry') {
      this.turn(this.rig.head, X, 0.35);
    } else if (act === 'point') {
      const side = p.side ?? 'R';
      const k = smooth(p.wing ?? 1);
      // stand tall, chest out, then the wing opens and points
      this.turn(this.rig.hips, X, -0.12 * k);
      this.pointWing(side, k, p.aim);
    } else if (act === 'liftoff' || act === 'land') {
      const k = act === 'liftoff' ? smooth((u - 0.3) / 0.4) : 1 - smooth((u - 0.6) / 0.35);
      this.body.rotation.x = -0.35 * k;
    }
    this.turn(this.rig.jaw, X, J.close + J.open * beakOpen);
    if (dove && (act === 'peck' || act === 'carry')) {
      // the dove has no peck clip: neck and head dip
      const dip = act === 'peck' ? Math.sin(Math.PI * u) : 0.45;
      this.turn(this.rig.neck, X, DOVE.peckNeck * dip);
      this.turn(this.rig.head, X, DOVE.peckHead * dip);
    }
    // breathing: the chest rises
    this.turn(this.rig.hips, X, 0.012 * breathe);
    // ---- head: look at a point, then extra turns
    let lookAt: THREE.Vector3Like | null = p.look ?? null;
    if (!lookAt && act === 'lie' && this.rig.head) {
      // default gaze: up at the sky, a little ahead of the beak
      this.group.updateMatrixWorld(true);
      const fw = V(Math.sin(p.yaw ?? 0), 0, Math.cos(p.yaw ?? 0));
      lookAt = this.rig.head.getWorldPosition(V(0, 0, 0)).add(fw.multiplyScalar(0.55)).add(V(0, 1, 0));
    }
    if (lookAt && this.rig.head) {
      const want = V(lookAt.x, lookAt.y, lookAt.z).sub(this.rig.head.getWorldPosition(V(0, 0, 0)));
      // a bird gazing up tips its head, but never points its beak straight at the zenith (that shows
      // the underside of the beak and reads as a gaping mouth)
      const horiz = Math.hypot(want.x, want.z);
      const el = Math.atan2(want.y, horiz);
      if (el > LOOK_MAX_EL) {
        const fw = horiz > 1e-4 ? V(want.x / horiz, 0, want.z / horiz) : V(Math.sin(p.yaw ?? 0), 0, Math.cos(p.yaw ?? 0));
        want.copy(fw.multiplyScalar(Math.cos(LOOK_MAX_EL))).add(V(0, Math.sin(LOOK_MAX_EL), 0));
      }
      const k = act === 'lie' ? 1 : act === 'nuzzle' ? 0.95 : 0.85;
      // a bird turns its head on its neck: half the turn in the neck when the rig has one
      if (this.rig.neck) this.aimChain(this.rig.neck, this.rig.head, this.rig.beak, want, k * 0.5, 0.8);
      this.aimChain(this.rig.head, this.rig.head, this.rig.beak, want, k, act === 'lie' ? 1.7 : 1.4);
    }
    if (act === 'nuzzle') this.turn(this.rig.head, Z, p.head?.tilt ?? 0.35);
    if (p.head) {
      this.turn(this.rig.head, Y, p.head.yaw ?? 0);
      this.turn(this.rig.head, X, -(p.head.pitch ?? 0));
      if (act !== 'nuzzle') this.turn(this.rig.head, Z, p.head.tilt ?? 0);
    }
    // ---- extra body tilt from the caller
    if (p.pitch || p.roll) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(p.pitch ?? 0), 0, p.roll ?? 0, 'YXZ'));
      this.body.quaternion.premultiply(q);
    }
    this.group.updateMatrixWorld(true);
    this.placeEyes();
    this.placeWingAxis();
  }

  /** the body's axis (hips to neck) in each bullfinch mesh's space, as posed now: the wing bend's centre line */
  private placeWingAxis() {
    if (!this.wingAxes.length || !this.rig.hips || !this.rig.neck) return;
    const h = this.rig.hips.getWorldPosition(V(0, 0, 0));
    const n = this.rig.neck.getWorldPosition(V(0, 0, 0));
    for (const w of this.wingAxes) {
      w.k.value = WING_BEND.k * this.foldK;
      w.a.copy(h);
      w.mesh.worldToLocal(w.a);
      w.b.copy(n);
      w.mesh.worldToLocal(w.b);
    }
  }

  /**
   * set each bullfinch eye on its painted eye as the skin has it now (CPU-skinned triangle corners, after the bones moved):
   * the bead's centre a little inside the surface along its normal, its iris (+y pole) facing out
   */
  private placeEyes() {
    if (!this.skinEyes.length) return;
    this.group.updateMatrixWorld(true);
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    const C = new THREE.Vector3();
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const head = this.headWorld().applyMatrix4(inv);
    for (const e of this.skinEyes) {
      const m = e.mesh;
      // mesh units → the group's units (the pivot's scale and the model's own root scale)
      const f = m.matrixWorld.getMaxScaleOnAxis() / Math.max(1e-9, this.group.matrixWorld.getMaxScaleOnAxis());
      m.getVertexPosition(e.tri[0], A).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      m.getVertexPosition(e.tri[1], B).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      m.getVertexPosition(e.tri[2], C).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      const p = A.clone().multiplyScalar(e.w[0]).addScaledVector(B, e.w[1]).addScaledVector(C, e.w[2]);
      const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      if (n.dot(p.clone().sub(head)) < 0) n.negate();
      e.eye.position.copy(p).addScaledVector(n, -e.r * DOVE_EYE.embed * f);
      e.eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      e.eye.scale.setScalar(f);
      e.eye.updateMatrixWorld(true);
    }
  }

  /** every bone's local transform plus the body and placement: what pose() produced (for poseBlend) */
  private snap() {
    const bones = [...this.rig.rest.keys()].map((b) => [b.quaternion.clone(), b.position.clone(), b.scale.clone()] as const);
    return {
      bones,
      body: [this.body.position.clone(), this.body.quaternion.clone()] as const,
      group: [this.group.position.clone(), this.group.quaternion.clone(), this.group.scale.clone()] as const,
    };
  }
  /**
   * A BLEND of two poses (k 0 = a, 1 = b): every bone slerped, the body and placement lerped. Use it for
   * every change of action (idle → sit, land → idle, lie → nuzzle …): pose() alone switches in one frame,
   * which pops. Both poses are pure functions of time, so a blend over a short window (0.25–0.5 s, eased)
   * reads as the bird moving from one to the other with weight.
   */
  poseBlend(a: BirdPose, b: BirdPose, k: number) {
    if (!this.inst) return;
    const w = clamp01(k);
    if (w <= 0) return this.pose(a);
    if (w >= 1) return this.pose(b);
    this.pose(a);
    const A = this.snap();
    const fa = this.foldK;
    this.pose(b);
    const B = this.snap();
    this.foldK = fa + (this.foldK - fa) * w;
    let i = 0;
    for (const bn of this.rig.rest.keys()) {
      const [qa, pa, sa] = A.bones[i];
      const [qb, pb, sb] = B.bones[i];
      bn.quaternion.copy(qa).slerp(qb, w);
      bn.position.copy(pa).lerp(pb, w);
      bn.scale.copy(sa).lerp(sb, w);
      i++;
    }
    this.body.position.copy(A.body[0]).lerp(B.body[0], w);
    this.body.quaternion.copy(A.body[1]).slerp(B.body[1], w);
    this.group.position.copy(A.group[0]).lerp(B.group[0], w);
    this.group.quaternion.copy(A.group[1]).slerp(B.group[1], w);
    this.group.scale.copy(A.group[2]).lerp(B.group[2], w);
    this.group.updateMatrixWorld(true);
    this.placeEyes();
    this.placeWingAxis();
  }
  /**
   * world positions of every `step`-th skinned vertex of the bird (after pose()): for contact checks
   * against another bird or a prop (nearestGap). CPU skinning: QA and setup only, not every sub-frame.
   */
  surfacePoints(step = 2): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    if (!this.inst) return out;
    this.group.updateMatrixWorld(true);
    for (const m of this.inst.meshes()) {
      const sm = m as THREE.SkinnedMesh;
      const n = sm.geometry.attributes.position.count;
      for (let i = 0; i < n; i += step) {
        const v = new THREE.Vector3();
        if (sm.isSkinnedMesh) sm.getVertexPosition(i, v);
        else v.fromBufferAttribute(sm.geometry.attributes.position as THREE.BufferAttribute, i);
        out.push(v.applyMatrix4(sm.matrixWorld));
      }
    }
    return out;
  }
  /**
   * surfacePoints, each tagged with the part its strongest skin bone belongs to: 'wingL' / 'wingR' (the shoulder
   * and everything under it), 'tail' (the tail base and under), 'head' (the head and under), else 'body'.
   * QA and setup only.
   */
  surfacePartPoints(step = 2): { p: THREE.Vector3; part: BirdPart }[] {
    const out: { p: THREE.Vector3; part: BirdPart }[] = [];
    if (!this.inst) return out;
    this.group.updateMatrixWorld(true);
    const under = (b: THREE.Object3D | undefined, root?: THREE.Object3D) => {
      for (let o: THREE.Object3D | null | undefined = b; o; o = o.parent) if (o === root) return true;
      return false;
    };
    for (const m of this.inst.meshes()) {
      const sm = m as THREE.SkinnedMesh;
      const n = sm.geometry.attributes.position.count;
      const si = sm.geometry.attributes.skinIndex;
      const sw = sm.geometry.attributes.skinWeight;
      const tag = new Map<number, BirdPart>();
      for (let i = 0; i < n; i += step) {
        const v = new THREE.Vector3();
        let part: BirdPart = 'body';
        if (sm.isSkinnedMesh && si && sw) {
          sm.getVertexPosition(i, v);
          let bi = 0;
          let bw = -1;
          for (let j = 0; j < 4; j++) {
            const w = sw.getComponent(i, j);
            if (w > bw) [bw, bi] = [w, si.getComponent(i, j)];
          }
          let tg = tag.get(bi);
          if (!tg) {
            const bone = sm.skeleton.bones[bi];
            tg = under(bone, this.rig.wingL[0]) ? 'wingL' : under(bone, this.rig.wingR[0]) ? 'wingR' : under(bone, this.rig.tailBase) ? 'tail' : under(bone, this.rig.head) ? 'head' : 'body';
            tag.set(bi, tg);
          }
          part = tg;
        } else v.fromBufferAttribute(sm.geometry.attributes.position as THREE.BufferAttribute, i);
        out.push({ p: v.applyMatrix4(sm.matrixWorld), part });
      }
    }
    return out;
  }

  beakWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.beak ? this.rig.beak.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
  headWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.head ? this.rig.head.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
  /** a point between the eyes (a little ahead of the head bone toward the beak) */
  eyeWorld() {
    const h = this.headWorld();
    const b = this.beakWorld();
    return h.lerp(b, 0.35);
  }
  chestWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.hips ? this.rig.hips.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
}

/**
 * the smallest distance between two point clouds (Bird.surfacePoints, or points sampled on a prop): a
 * contact check. Under ~3 mm the surfaces touch; two birds' bodies should stay well clear of that unless a
 * pose wants them to touch (a head resting on the other's).
 */
export function nearestGap(a: THREE.Vector3[], b: THREE.Vector3[]) {
  let best = Infinity;
  for (const p of a) for (const q of b) {
    const d = p.distanceToSquared(q);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * A tender two-shot that makes the birds read as birds: a mid-distance three-quarter profile from the
 * side away from the big moon, slightly below eye level, so the moon rims their heads, beaks, wings and
 * tails against the Milky Way and the grass in front goes soft. Pass the birds (or any points) and get a
 * camera; nudge with `az` (radians round from the moon's opposite), `dist`, `height`.
 *   const cam = profileShot(cin, [him, her], { az: 0.45 });  cin.shot(cam.pos, cam.target, cam)
 */
export function profileShot(cin: Cinema, birds: (Bird | THREE.Vector3Like)[], o: { az?: number; dist?: number; height?: number; fov?: number } = {}) {
  const pts = birds.map((b) => (b instanceof Bird ? b.headWorld().lerp(b.chestWorld(), 0.4) : V(b.x, b.y, b.z)));
  const c = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / Math.max(1, pts.length));
  let spread = 0;
  for (const p of pts) spread = Math.max(spread, p.distanceTo(c));
  const P = cin.portrait;
  const fov = o.fov ?? (P ? 40 : 26);
  const dist = o.dist ?? Math.max(0.9, (spread + BIRD.length * 0.9) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (P ? 1.0 : 0.55));
  const away = V(-SKY.moonA.x, 0, -SKY.moonA.z).normalize();
  const az = o.az ?? 0.45;
  const dir = V(away.x * Math.cos(az) - away.z * Math.sin(az), 0, away.x * Math.sin(az) + away.z * Math.cos(az));
  const pos = c.clone().addScaledVector(dir, dist);
  pos.y = c.y + (o.height ?? 0.03);
  // aim a little above the birds so the sky (and the band) fills the top of frame
  const target = c.clone().add(V(0, dist * (P ? 0.1 : 0.06), 0));
  // a parting in the grass along the line of sight (pass to CnWorld.update's `clear`), keeping the
  // nearest blades as soft foreground
  const clear = [0.3, 0.5, 0.7, 0.88, 1.0].map((f) => ({ x: c.x + (pos.x - c.x) * f, z: c.z + (pos.z - c.z) * f, r: 0.1 + 0.12 * f, press: 0.9 }));
  return { pos, target, fov, focus: pos.distanceTo(c), aperture: P ? 0.004 : 0.005, clear };
}

export class Flock {
  readonly group = new THREE.Group();
  readonly birds: Bird[] = [];
  readonly ready: Promise<void>;
  /** `tint` / `sheen`: the plumage look for every bird in the flock (a dark tint reads as a silhouette against a moon) */
  /** `fill`: a light only this flock sees (BirdFill; off unless passed) */
  constructor(n: number, o: { env: THREE.Texture; model?: 'bird' | 'dove' | 'mix'; tint?: THREE.ColorRepresentation; sheen?: THREE.ColorRepresentation; fill?: BirdFill }) {
    for (let i = 0; i < n; i++) {
      const model: RigId = o.model === 'bird' ? 'bird' : o.model === 'mix' ? (h1(i * 9.1) < 0.3 ? 'bird' : 'dove') : 'dove';
      const b = new Bird('flock', { env: o.env, model, seed: 10 + i, tint: o.tint, sheen: o.sheen, fill: o.fill });
      this.birds.push(b);
      this.group.add(b.group);
    }
    this.ready = Promise.all(this.birds.map((b) => b.ready)).then(() => undefined);
  }
  update(_t: number, poseOf: (i: number) => BirdPose | null) {
    this.birds.forEach((b, i) => {
      const p = poseOf(i);
      b.group.visible = !!p;
      if (p) b.pose(p);
    });
  }
}
