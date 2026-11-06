import * as THREE from 'three';
import { AlPerson, type ArmPose, type ArmMix } from './al-people.ts';
import { lookFor, specFor, WARDROBE, HAND_SHAPES, HEAD_SCALE, HAT_DEPTH, type Role, type HandShape } from './al-people-parts.ts';
import { peopleMaterial, plainMaterial, type RegionLook, type Medium } from './al-people-mat.ts';
import { SD } from '../songs/shut/palette.ts';
import { D_PEOPLE } from '../songs/shut/copy.ts';
import { SEATS, seatFrame, type SeatFrame } from './sd-stadium-map.ts';
import { rigFor, sdBodyFor, fanH, FAN_TOPS, FAN_LEGS, FAN_HATS, type SdRole } from './sd-people-cast.ts';
import { sdPieceGeometry } from './sd-people-mesh.ts';
import type { SdBodySpec } from './sd-people-sculpt.ts';
export { SD_ROLE_NAMES, type SdRole } from './sd-people-cast.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { boxOf } from '../kit/contact.ts';
import { SDL_U, SDL_GLSL } from './sd-stadium-light.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * THE PEOPLE (No. 18 "Shut It Down", builder D; used by C's pre-chorus 2, D's bridge and quarter, E's chorus 3
 * and outro, and anyone's near rows). Storyboard: docs/storyboard-18.md › The look (the people) and Ownership.
 * Owner: sd-d. The API only grows; tell the director when it changes.
 *
 * A present-day crowd in a floodlit stadium, adapted from No. 16's sculpted people (heroes/al-people*.ts: their
 * rig, hands, sculpts and cloth shaders) into roles in their own clothes. **Seen from behind, in profile against
 * the floodlight and by their hands and sleeves, never a close face** (No. 16's faces were its weak point).
 * Nobody is a real person; the police officer and the soldier are marchers in a crowd, never a line.
 *
 * ── Units and frame ──────────────────────────────────────────────────────
 *   Metres. A person's origin is the point between the feet on the floor (for a seated person: the floor of
 *   their row, the tread); yaw 0 faces +Z; the figure's +X is its own LEFT. A seated person's hips sit
 *   SEAT_H above the floor (sit = 1).
 *
 * ── THE CAST (SD_ROLES; `variant` picks the look within a role) ─────────
 *   'mom'      a mum (sweep 8: the baby in a carrier on her back read from behind as a plush toy; the props 'carrierBack' and 'carrier' remain, unused), a
 *              knit jumper, a beanie (the prop 'carrier' is the front-carrier version)
 *   'dad'      a dad in a canvas work jacket and a ball cap; with `shoulders: true` (default) a child rides on
 *              his shoulders, his hands on her shins, her card held up over his head
 *   'cop'      a police officer: navy uniform, shirt and tie, a peaked cap with a badge (a marcher, no kit)
 *   'soldier'  a soldier in an olive jumper and a maroon beret (a marcher, no weapon)
 *   'nurse'    a nurse in teal scrubs with a lanyard
 *   'farmer'   a farmer in a waxed jacket and a flat cap
 *   'cook'     a cook in whites, sleeves rolled, a pleated toque
 *   'teacher'  a teacher in a tweed jacket and a scarf
 *   'student'  a student in a hoodie (hood down) with a backpack
 *   'grandma'  a grandmother in a long coat with a fur collar, grey hair in a bun, a knitted hat
 *   'builder'  a construction worker: hi-vis jacket with reflective bands, a hard hat
 *   'kid'      a child (a smaller body, a bigger head) in a bobble hat
 *   'fan'      everyone else: variant (any integer) picks a body, head, skin, hair, colours and hat (beanie,
 *              cap, hood, scarf, nothing) deterministically
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   import { SdPerson, preloadSdPeople } from '../../../heroes/sd-people.ts';
 *   preloadSdPeople(['mom', 'dad', 'cop']);           // optional: start meshing early (baked meshes load fast)
 *   const p = new SdPerson('cop', { env: ctx.cin.envMap, card: { front: SD.cardRed, back: SD.cardWhite }, seat: [37, 12, 9] });
 *   ctx.group.add(p.group); await p.ready;
 *
 * ── Every sub-frame (pure) ───────────────────────────────────────────────
 *   p.update(sub.t, pose)       SdPose (all optional):
 *     seat                       a seat of A's map (SEATS index): stand at it (sit 0) or sit in it (sit 1); pos then
 *                                offsets it (m) and yaw adds a turn. Without it:
 *     pos, yaw, scale            placement (world)
 *     sit                        0 standing … 1 seated (hips on a seat SEAT_H above pos)
 *     card                       the card's height: 0 on the lap … 0.5 at the chest … 1 up in front of the face
 *                                (the stunt's hold) … 1.5 overhead (arms up; marching). Both hands on its side edges
 *     cardFlip                   0 front out (the stunt side faces the field) … 1 turned over (the back out)
 *     cardOn                     false: no card (empty hands)
 *     look / lookAmt             a world point the head turns to (clamped), how far (default 0.8)
 *     turn                       turn round in the seat (radians, + toward its left): shoulders and head
 *     laugh                      0..1 head back, shoulders shaking
 *     talk                       0..1 turned to a neighbour, a hand gesturing (E's "Talk about it.")
 *     point                      0..1 the right forefinger points at their own chest ("that means you", "US")
 *     reach                      { side, at, amt, hand }: one hand to a world point (a fist bump across the aisle)
 *     torch                      0..1 the right hand raises a phone overhead, its torch toward the field
 *     torchOn                    0..1 the torch's LED (the only thing on a person that glows)
 *     walk                       walk phase in steps (legs swing; the caller moves pos along the path)
 *     lean, sway, nod, tilt      body and head (as AlPerson)
 *     seed                       a per-person offset for idle motion (default from the person)
 *     visible
 *   Child on the dad's shoulders: posed by the dad (pose.child: { card, laugh } passes to her).
 *
 * ── Queries (after update) ───────────────────────────────────────────────
 *   p.anchor('head' | 'top' | 'chest' | 'handL' | 'handR' | 'feet' | 'card' | 'torch')   world point
 *   p.cardFrame()               the card's world matrix (centre, +Z out of its FRONT face)
 *   p.spheres()                 hand collision spheres (kit/contact.ts)
 *   p.cardBox()                 the card as a kit/contact.ts box { center, half, quat, name }
 *   SEAT_H, CARD (size), torchLight (a THREE.SpotLight child of the phone; enable with `torchLight: true`)
 *
 * ── THE CROWD: SdCrowd (instanced; thousands) ────────────────────────────
 *   For the field full of marchers (E), the march down the aisles and round the track (D), anything far.
 *   Simple figures in mixed clothes (skin, hair, hats vary), legs that walk, arms that raise a card overhead,
 *   lit by the scene's lights (MeshStandardMaterial).
 *     const crowd = new SdCrowd({ n: 4000, seed: 7, env });  ctx.group.add(crowd.group);
 *     crowd.update(t, (i, m) => { m.x = …; m.z = …; m.yaw = …; m.walk = phase; m.walkAmt = 1; m.up = 0..1;
 *                                 m.sky = 0..1 (the overhead card pitched back flat, front to the sky: aerials);
 *                                 m.flip = 0..1 (turned over about its horizontal axis); m.color / m.back = [r, g, b]
 *                                 (the card's front and back, linear 0..1); m.visible = true; });
 *     new SdCrowd({ n, seed, env, detail: 'far' })   a lighter figure for aerials and the far side
 *     crowd.seedOf(i) → 0..1     a stable random per marcher (pace, delay)
 *   Layout helpers: crowdField(n, rect, seed), trackPoint(s, lane, track) (see TRACK).
 *
 * Every on-screen word: copy.ts › D_PEOPLE (the card's stencilled seat number). Built to be edited: the cast
 * in SD_ROLES and FAN_*, the wardrobe swatches in WEAR, the props as small builders below.
 */

// ====================================================================== constants
/** the stunt card: 40 × 30 cm card stock, its bow (m at the centre) */
export const CARD = { w: 0.4, h: 0.3, t: 0.0025, bow: 0.008 };
/** a stadium seat pan's height above its row's tread (m) */
export const SEAT_H = 0.44;
/** how the held card sits in chest space (m): face height, chest height, lap */
const HOLD = {
  face: { y: 0.27, z: 0.36 },
  chest: { y: 0.0, z: 0.32 },
  lap: { y: -0.36, z: 0.3 },
  over: { y: 0.66, z: 0.2 },
};

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lin = (hex: number) => new THREE.Color().setHex(hex, THREE.SRGBColorSpace);

// ====================================================================== the wardrobe (present-day)
const R = (live: number, rough: number, medium: Medium, o: Partial<RegionLook> = {}): RegionLook => ({ live, film: 0.5, rough, medium, ...o });
/** skin tones (sRGB): a world crowd */
export const SKIN = [0xf0cdb4, 0xe2b898, 0xd8a47c, 0xc08a60, 0xa06a46, 0x7e4e32, 0x5a3422];
/**
 * THE LAUGH (round 3, mv-talk): a figure laughs in "ha"s, each a quick eased catch (the first `catch` of its cycle)
 * and a slower eased release, the rate drifting between `rate` ± `rateVar` ha a second, the bursts swelling and fading
 * on a slow drift (`burstHz`, down to `burstMin`) and every figure on its own phase, so neighbours never laugh in
 * unison; each "ha" nods the head `nod` rad and pumps the body `lean` rad. (r2: one constant 4.6 Hz sine bobbed every
 * laughing figure's head and body, a buzz: the user's "the people talking look really unnatural".)
 */
export const LAUGH_HA = { rate: 4.0, rateVar: 0.7, rateHz: 0.37, catch: 0.4, burstHz: 0.55, burstMin: 0.45, nod: 0.03, lean: 0.035 };
/** 0..1: the laugh's "ha" at t (pure in t) */
function haAt(t: number, seed: number) {
  const L = LAUGH_HA;
  const w = 2 * Math.PI * L.rateHz;
  const ph = L.rate * t + (L.rateVar / w) * Math.sin(w * t + seed * 5.1) + seed * 0.37;
  const f = ph - Math.floor(ph);
  const ha = f < L.catch ? sstep(0, L.catch, f) : 1 - sstep(L.catch, 1, f);
  const burst = L.burstMin + (1 - L.burstMin) * (0.5 + 0.5 * Math.sin(2 * Math.PI * L.burstHz * t + seed * 3.3));
  return ha * burst;
}

export const HAIR = { black: 0x100c0a, dark: 0x24170e, brown: 0x3e2818, auburn: 0x5e2a16, fair: 0xb08c58, grey: 0x9a948a, white: 0xcfcac2 };
/** the swatches people wear */
export const WEAR = {
  // cloth at night is matte: roughness 0.86+, a weave or knit in the normal (the medium), a low soft sheen, and the
  // baked creases (elbows, collar, the hips) darkened (cav 0.8)
  denim: R(0x34475f, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  denimDark: R(0x1e2838, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  chino: R(0x8a7a5c, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  black: R(0x16161a, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  charcoal: R(0x2e3036, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  knitRust: R(0x9a4a2a, 0.94, 'knit', { sheen: 0.18, cav: 0.85 }),
  knitCream: R(0xe2dccb, 0.94, 'knit', { sheen: 0.18, cav: 0.85 }),
  knitNavy: R(0x26304a, 0.94, 'knit', { sheen: 0.18, cav: 0.85 }),
  knitGreen: R(0x35503a, 0.94, 'knit', { sheen: 0.18, cav: 0.85 }),
  olive: R(0x4a5032, 0.94, 'knit', { sheen: 0.16, cav: 0.85 }),
  hoodieGrey: R(0x6e7078, 0.96, 'wool', { sheen: 0.2, cav: 0.85 }),
  hoodieRed: R(0x8e2a2a, 0.96, 'wool', { sheen: 0.2, cav: 0.85 }),
  // a puffer's nylon has a little more sheen than wool, never gloss
  puffer: R(0x1f3a5a, 0.72, 'satin', { sheen: 0.18, cav: 0.85 }),
  pufferRed: R(0xa8262a, 0.72, 'satin', { sheen: 0.18, cav: 0.85 }),
  pufferBlack: R(0x15161a, 0.7, 'satin', { sheen: 0.2, cav: 0.85 }),
  canvas: R(0x7c6236, 0.92, 'wool', { sheen: 0.1, cav: 0.8 }),
  wax: R(0x3a3a24, 0.78, 'satin', { sheen: 0.16, cav: 0.85 }),
  tweed: R(0x6a5440, 0.92, 'tweed', { cav: 0.8 }),
  navy: R(0x182033, 0.9, 'wool', { sheen: 0.12, cav: 0.8 }),
  shirtBlue: R(0xb8c8dc, 0.86, 'poplin', { sheen: 0.1, cav: 0.7 }),
  shirtWhite: R(0xf0eee8, 0.86, 'poplin', { sheen: 0.1, cav: 0.7 }),
  tieBlack: R(0x0e0e10, 0.8, 'wool', { sheen: 0.1 }),
  scrubs: R(0x2a7c80, 0.88, 'poplin', { sheen: 0.1, cav: 0.8 }),
  whites: R(0xf2f0ea, 0.88, 'poplin', { sheen: 0.1, cav: 0.7 }),
  hivis: R(0xd4ec2a, 0.86, 'wool', { sheen: 0.12, cav: 0.8 }),
  coatCamel: R(0x9a7448, 0.92, 'wool', { sheen: 0.14, cav: 0.8 }),
  coatPlum: R(0x4e2a3e, 0.92, 'wool', { sheen: 0.14, cav: 0.8 }),
  fur: R(0x5a4636, 0.95, 'fur'),
  shoe: R(0x18140f, 0.7, 'wool', { cav: 0.6 }),
  trainer: R(0xdedad2, 0.88, 'wool', { cav: 0.7 }),
  boot: R(0x2a1e14, 0.75, 'wool', { cav: 0.6 }),
  button: R(0x1a1410, 0.6, 'wool'),
  brass: R(0xb08a40, 0.4, 'patent', { metal: 1 }),
  /** retro-reflective tape on hi-vis: silver-grey, a broad soft sheen */
  reflect: R(0xc4c8cc, 0.55, 'satin', { sheen: 0.7, cav: 0.4 }),
};
type Wear = keyof typeof WEAR;

/** the student's backpack (chest space, m): the body's size (w, h, depth), its rounding, its centre height; the front
 *  pocket's size */
const BACKPACK = { body: [0.29, 0.4, 0.13], round: 0.045, y: -0.08, pocket: [0.21, 0.16, 0.05] };

/** glove colours (dark knits and fleece) and the hands' scale (No. 16's hands are a touch big for a crowd) */
const GLOVES = [0x1a1a1e, 0x2a2420, 0x24303a, 0x3a2420, 0x2c2c30, 0x45403a];
const HAND_K = 0.92;

/** hats and props (built below) */
export type HatKind = 'none' | 'beanie' | 'bobble' | 'cap' | 'police' | 'beret' | 'hardhat' | 'toque' | 'flat' | 'knit' | 'hood';
export type PropKind = 'carrier' | 'carrierBack' | 'lanyard' | 'scarf' | 'backpack' | 'hivis' | 'hood' | 'epaulettes';


export interface SdRoleDef {
  /** the No. 16 rig the body is built on (its bones, its hands) and the No. 16 head (face, hair) on it */
  body: [Role, number];
  /** the present-day body sculpted over the rig (heroes/sd-people-sculpt.ts; the shapes: sd-people-cast.ts) */
  sd: SdBodySpec;
  head: [Role, number];
  /** height to the crown (m) */
  stature: number;
  skin: number;
  hair: number;
  /** body regions: jacket, trim (lapels), shirt, tie, trousers, shoes, extra */
  wear: { jacket: Wear; trim?: Wear; shirt?: Wear; tie?: Wear; trousers: Wear; shoes: Wear; extra?: Wear };
  hat: HatKind;
  hatColor?: number;
  props: PropKind[];
  propColor?: number;
  /** head scale over an adult's (a child's bigger head) */
  headScale?: number;
  /** gloves (default: most people, deterministically) */
  gloves?: boolean;
}

/** the named roles (variants vary skin and hair) */
function roleDef(role: SdRole, v: number): SdRoleDef {
  const sk = (a: number) => SKIN[(a + v * 3) % SKIN.length];
  switch (role) {
    case 'mom':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['bride', 0], stature: 1.66, skin: sk(1), hair: [HAIR.brown, HAIR.auburn, HAIR.black][v % 3], wear: { jacket: 'knitRust', trousers: 'denim', shoes: 'trainer' }, hat: 'beanie', hatColor: 0x2c3a4e, props: [], propColor: 0x2e3448 };
    case 'dad':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['sailor', 0], stature: 1.8, skin: sk(4), hair: HAIR.dark, wear: { jacket: 'canvas', trim: 'canvas', shirt: 'knitNavy', tie: 'knitNavy', trousers: 'denimDark', shoes: 'boot' }, hat: 'cap', hatColor: 0x23314a, props: [] };
    case 'cop':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['sailor', 2], stature: 1.79, skin: sk(5), hair: HAIR.black, wear: { jacket: 'navy', trim: 'navy', shirt: 'shirtBlue', tie: 'tieBlack', trousers: 'navy', shoes: 'shoe' }, hat: 'police', hatColor: 0x161c2c, props: ['epaulettes'] };
    case 'soldier':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['groom', 0], stature: 1.78, skin: sk(2), hair: HAIR.dark, wear: { jacket: 'olive', trousers: 'olive', shoes: 'boot' }, hat: 'beret', hatColor: 0x5a1820, props: ['epaulettes'] };
    case 'nurse':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['lady', 0], stature: 1.65, skin: sk(6), hair: HAIR.black, wear: { jacket: 'scrubs', trousers: 'scrubs', shoes: 'trainer' }, hat: 'beanie', hatColor: 0x2a2a34, props: ['lanyard'], propColor: 0x2a54a8 };
    case 'farmer':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['official', 0], stature: 1.77, skin: sk(1), hair: HAIR.grey, wear: { jacket: 'wax', trim: 'wax', shirt: 'knitGreen', tie: 'knitGreen', trousers: 'chino', shoes: 'boot' }, hat: 'flat', hatColor: 0x5a4a36, props: [] };
    case 'cook':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['barber', 3], stature: 1.75, skin: sk(3), hair: HAIR.dark, wear: { jacket: 'whites', shirt: 'whites', tie: 'whites', trousers: 'charcoal', shoes: 'shoe', extra: 'whites' }, hat: 'toque', props: [] };
    case 'teacher':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['lady', 0], stature: 1.68, skin: sk(2), hair: HAIR.fair, wear: { jacket: 'coatCamel', shirt: 'knitCream', tie: 'knitRust', trousers: 'black', shoes: 'shoe', extra: 'knitCream' }, hat: 'knit', hatColor: 0x3a5a4a, props: [] };
    case 'student':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['groom', 0], stature: 1.76, skin: sk(5), hair: HAIR.black, wear: { jacket: 'hoodieGrey', trousers: 'denim', shoes: 'trainer' }, hat: 'hood', props: ['backpack'], propColor: 0x1e2a1e };
    case 'grandma':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['lady', 0], stature: 1.6, skin: sk(0), hair: HAIR.white, wear: { jacket: 'coatPlum', trim: 'coatPlum', shirt: 'knitCream', tie: 'knitGreen', trousers: 'charcoal', shoes: 'shoe', extra: 'knitCream' }, hat: 'knit', hatColor: 0x9a3a52, props: [] };
    case 'builder':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['sailor', 1], stature: 1.82, skin: sk(3), hair: HAIR.brown, wear: { jacket: 'hivis', trousers: 'denimDark', shoes: 'boot', extra: 'reflect' }, hat: 'hardhat', hatColor: 0xf2c230, props: [] };
    case 'kid':
      return { body: rigFor(role, v), sd: sdBodyFor(role, v), head: ['bride', 0], stature: 1.06, skin: sk(1), hair: HAIR.auburn, wear: { jacket: 'pufferRed', trousers: 'denim', shoes: 'trainer' }, hat: 'bobble', hatColor: 0x2a6a8a, props: [], headScale: 1.32 };
    case 'fan':
      return fanDef(v);
  }
}

/** everyone else: bodies, heads, colours and hats by variant (deterministic) */
const FAN_HEADS: [Role, number][] = [['groom', 0], ['sailor', 0], ['sailor', 2], ['bride', 0], ['lady', 0], ['technician', 0], ['official', 0], ['midgley', 0], ['barber', 3]];
/** most heads covered on a cold night (so No. 16's sculpted hair rarely shows) */
const HAT_COLS = [0x1e2a3a, 0x8a2a2a, 0x2e4a2e, 0xd8d2c4, 0x14141a, 0xa86a20, 0x3a2a4e];
export function fanDef(v: number): SdRoleDef {
  const h = (k: number) => fanH(v, k);
  const head = FAN_HEADS[Math.floor(h(1) * FAN_HEADS.length)];
  const female = head[0] === 'bride' || head[0] === 'lady';
  const old = head[0] === 'official';
  const top = FAN_TOPS[Math.floor(h(3) * FAN_TOPS.length)] as Wear;
  const hat = FAN_HATS[Math.floor(h(11) * FAN_HATS.length)] as HatKind;
  const knits: Wear[] = ['knitRust', 'knitNavy', 'knitGreen', 'hoodieRed', 'knitCream'];
  const sa = knits[Math.floor(h(15) * knits.length)];
  const sb: Wear = sa === 'knitCream' ? 'knitNavy' : h(16) < 0.5 ? 'knitCream' : 'charcoal';
  return {
    body: rigFor('fan', v),
    sd: sdBodyFor('fan', v),
    head,
    stature: (female ? 1.6 : 1.7) + h(4) * 0.16,
    skin: SKIN[Math.floor(h(5) * SKIN.length)],
    hair: old ? HAIR.grey : [HAIR.black, HAIR.dark, HAIR.brown, HAIR.auburn, HAIR.fair, HAIR.black][Math.floor(h(8) * 6)],
    wear: { jacket: top, shirt: 'knitCream', tie: sa, trousers: FAN_LEGS[Math.floor(h(9) * FAN_LEGS.length)] as Wear, shoes: h(10) < 0.5 ? 'trainer' : 'boot', extra: sb },
    hat,
    hatColor: HAT_COLS[Math.floor(h(12) * HAT_COLS.length)],
    props: [],
    propColor: [0x6a3a5a, 0x2a4a8a, 0xd8b030, 0x2e6a3e][Math.floor(h(13) * 4)],
  };
}

/** start meshing the sculpts these roles use (the baked cache makes this fast) */
export function preloadSdPeople(roles: (SdRole | [SdRole, number])[]) {
  const seen = new Set<string>();
  for (const r of roles) {
    const [role, v] = Array.isArray(r) ? r : [r, 0];
    const d = roleDef(role, v);
    for (const [ro, va] of [d.body, d.head]) {
      const k = `${ro}/${va}`;
      if (seen.has(k)) continue;
      seen.add(k);
      void new AlPerson(ro, { mode: 'live', variant: va }).ready;
    }
  }
}

// ====================================================================== textures (shared, built once)
let KNIT: THREE.Texture | null = null;
function knitTexture() {
  if (KNIT) return KNIT;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 64, 64);
  // rib columns of little V stitches
  for (let x = 0; x < 64; x += 8)
    for (let y = 0; y < 64; y += 6) {
      g.fillStyle = '#b0b0b0';
      g.beginPath();
      g.ellipse(x + 2.2, y + 3, 1.8, 3.2, 0.5, 0, Math.PI * 2);
      g.ellipse(x + 5.8, y + 3, 1.8, 3.2, -0.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#404040';
      g.fillRect(x + 7.4, y, 0.8, 6);
    }
  KNIT = new THREE.CanvasTexture(c);
  KNIT.wrapS = KNIT.wrapT = THREE.RepeatWrapping;
  KNIT.repeat.set(10, 3);
  return KNIT;
}

function stripesTexture(a: number, b: number) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 64;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#' + (i % 2 ? a : b).toString(16).padStart(6, '0');
    g.fillRect(0, i * 8, 8, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** cloth for props: matte, soft sheen, the scene's env kept faint */
function cloth(hex: number, env?: THREE.Texture, o: THREE.MeshPhysicalMaterialParameters = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: lin(hex), roughness: 0.9, sheen: 0.6, sheenRoughness: 0.6, sheenColor: 0xffffff, ...o });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.05;
  }
  return m;
}
function knit(hex: number, env?: THREE.Texture) {
  return cloth(hex, env, { bumpMap: knitTexture(), bumpScale: 1.2 });
}

// ====================================================================== props (geometry builders)
function lathe(profile: [number, number][], depth = HAT_DEPTH, seg = 40) {
  // a lathe faces outward only when its profile runs counter-clockwise in (r, y) (up the outside, like the toque);
  // the hard hat's and the police cap's ran top-down, clockwise, so their shells were inside out: culled from
  // outside, the near wall vanished and the far wall's inside showed BEHIND the head, the hair poking "through" the
  // hat (sweep 7, the stranger's hard hat in the walk). Any clockwise profile is reversed here.
  let area = 0;
  for (let i = 0; i < profile.length; i++) {
    const [x0, y0] = profile[i];
    const [x1, y1] = profile[(i + 1) % profile.length];
    area += x0 * y1 - x1 * y0;
  }
  const prof = area < 0 ? [...profile].reverse() : profile;
  const g = new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)),
    seg,
  );
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}
const mk = (g: THREE.BufferGeometry, m: THREE.Material, at?: [number, number, number], rot?: [number, number, number]) => {
  const o = new THREE.Mesh(g, m);
  if (at) o.position.set(...at);
  if (rot) o.rotation.set(...rot);
  o.castShadow = o.receiveShadow = true;
  return o;
};

/** a hat on the head bone (head space; the seat of a hat is RIG.hatSeat = [0, 0.172, -0.006]) */
function buildHat(kind: HatKind, col: number, env?: THREE.Texture): THREE.Object3D | null {
  const g = new THREE.Group();
  const seat = new THREE.Vector3(0, 0.172, -0.006);
  switch (kind) {
    case 'none':
      return null;
    case 'beanie':
    case 'bobble':
    case 'knit': {
      const m = knit(col, env);
      const dome = new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      // (a bobble hat is roomier, over a child's hair: its back poked through the shell, a red hole from above: sweep 8)
      const roomy = kind === 'bobble' ? 1.25 : 1;
      dome.scale(kind === 'bobble' ? 1.05 : 1.0, kind === 'knit' ? 0.9 : kind === 'bobble' ? 1.14 : 1.08, HAT_DEPTH * roomy);
      g.add(mk(dome, m, [0, -0.035, 0]));
      const cuff = new THREE.TorusGeometry(0.1, 0.017, 10, 40);
      cuff.rotateX(Math.PI / 2);
      cuff.scale(kind === 'bobble' ? 1.05 : 1, 1, HAT_DEPTH * roomy);
      g.add(mk(cuff, m, [0, -0.028, 0]));
      if (kind === 'bobble') g.add(mk(new THREE.SphereGeometry(0.038, 14, 10), cloth(0xf2eee4, env, { roughness: 1, sheen: 1 }), [0, 0.085, 0]));
      g.rotation.x = -0.12;
      break;
    }
    case 'cap': {
      const m = cloth(col, env, { roughness: 0.85 });
      const dome = new THREE.SphereGeometry(0.1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1, 0.82, HAT_DEPTH);
      g.add(mk(dome, m, [0, -0.02, 0]));
      const bill = new THREE.CylinderGeometry(0.085, 0.085, 0.006, 24, 1, false, -Math.PI / 2, Math.PI);
      bill.scale(1, 1, 0.95);
      g.add(mk(bill, m, [0, -0.018, 0.1], [0.12, 0, 0]));
      g.add(mk(new THREE.SphereGeometry(0.008, 8, 6), m, [0, 0.062, 0]));
      break;
    }
    case 'police': {
      const m = cloth(col, env, { roughness: 0.75 });
      g.add(mk(lathe([[0.0, 0.088], [0.118, 0.09], [0.126, 0.083], [0.118, 0.07], [0.1, 0.04], [0.095, 0.0], [0.0, 0.0]], HAT_DEPTH * 1.02), m));
      g.add(mk(lathe([[0.0965, 0.0], [0.0985, 0.034], [0.097, 0.035]], HAT_DEPTH * 1.02), cloth(0x08080a, env, { roughness: 0.5 })));
      const visor = new THREE.CylinderGeometry(0.09, 0.09, 0.005, 24, 1, false, -Math.PI / 2, Math.PI);
      visor.scale(1, 1, 0.75);
      g.add(mk(visor, new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.15, clearcoat: 1, envMap: env ?? null, envMapIntensity: 0.3 }), [0, -0.002, 0.098], [0.32, 0, 0]));
      const badge = new THREE.CylinderGeometry(0.016, 0.016, 0.004, 6);
      badge.rotateX(Math.PI / 2);
      g.add(mk(badge, new THREE.MeshPhysicalMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 1, envMap: env ?? null, envMapIntensity: 0.6 }), [0, 0.05, 0.123], [-0.25, 0, 0]));
      break;
    }
    case 'beret': {
      const m = cloth(col, env, { roughness: 0.95, sheen: 0.8 });
      const top = new THREE.SphereGeometry(1, 32, 16);
      top.scale(0.118, 0.034, 0.13);
      g.add(mk(top, m, [-0.018, 0.03, -0.004], [0, 0, 0.2]));
      const band = new THREE.TorusGeometry(0.095, 0.009, 8, 40);
      band.rotateX(Math.PI / 2);
      band.scale(1, 1, HAT_DEPTH);
      g.add(mk(band, cloth(0x1a1210, env, { roughness: 0.6 }), [0, 0.004, 0]));
      g.add(mk(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xb8902e, roughness: 0.3, metalness: 1, envMap: env ?? null, envMapIntensity: 0.6 }), [0.05, 0.024, 0.088]));
      break;
    }
    case 'hardhat': {
      // a hard hat sits deep over the hair: a high dome, a short peak at the front and a narrow brim round it
      const m = new THREE.MeshPhysicalMaterial({ color: lin(col), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, envMap: env ?? null, envMapIntensity: 0.15 });
      g.add(mk(lathe([[0.0, 0.16], [0.06, 0.155], [0.1, 0.125], [0.118, 0.07], [0.122, 0.0], [0.13, -0.008], [0.13, -0.016], [0.118, -0.012], [0.0, 0.0]], 1.14, 48), m, [0, -0.045, 0]));
      const peak = new THREE.CylinderGeometry(0.11, 0.11, 0.008, 24, 1, false, -Math.PI / 2, Math.PI);
      peak.scale(1, 1, 0.55);
      g.add(mk(peak, m, [0, -0.056, 0.105], [0.18, 0, 0]));
      // the ridge front to back over the crown, following the dome (sweep 7: a straight 26 cm bar at the crown's
      // height stood 8 cm clear of the dome at both ends, a yellow stick poking out of the hat in the seam close).
      // A tube through the dome's own profile knots (front, crown, back), each pushed 3 mm out from the dome's centre
      const knots: [number, number][] = [[0.118, 0.07], [0.1, 0.125], [0.06, 0.155], [0, 0.16]];
      const pts = [...knots.map(([r, y]) => [r, y] as const), ...[...knots].reverse().slice(1).map(([r, y]) => [-r, y] as const)].map(([r, y]) => {
        const v = new THREE.Vector3(0, y - 0.05, r * 1.14);
        return v.setLength(v.length() + 0.003).add(new THREE.Vector3(0, 0.05 - 0.045, 0));
      });
      g.add(mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 48, 0.009, 8, false), m));
      for (const end of [pts[0], pts[pts.length - 1]]) g.add(mk(new THREE.SphereGeometry(0.009, 10, 8), m, [end.x, end.y, end.z]));
      break;
    }
    case 'toque': {
      const m = cloth(0xf4f2ec, env, { roughness: 0.7, sheen: 0.4 });
      const prof: [number, number][] = [[0.098, 0.0], [0.1, 0.05], [0.112, 0.15], [0.122, 0.21], [0.11, 0.235], [0.0, 0.24]];
      const geo = lathe(prof, HAT_DEPTH, 64);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < 0.05 || y > 0.225) continue;
        const a = Math.atan2(p.getZ(i), p.getX(i));
        const k = 1 + 0.035 * Math.max(0, Math.sin(a * 16)) * sstep(0.05, 0.12, y);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
      }
      geo.computeVertexNormals();
      g.add(mk(geo, m, [0, -0.02, 0]));
      break;
    }
    case 'hood': {
      // a hood up: a soft shell over the head, open at the face, its rim rolled round the opening, a seam down the
      // back, and the cloth folding where it gathers at the nape
      const mat = new THREE.MeshPhysicalMaterial({ color: lin(col), roughness: 0.96, sheen: 0.3, sheenRoughness: 0.7, sheenColor: 0xffffff, side: THREE.DoubleSide, envMap: env ?? null, envMapIntensity: 0.04 });
      const phi0 = Math.PI * 0.8;
      const phiL = Math.PI * 1.4;
      const thL = Math.PI * 0.74;
      const shell = new THREE.SphereGeometry(0.128, 56, 28, phi0, phiL, 0, thL);
      const pos = shell.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const r = v.length();
        const th = Math.acos(Math.max(-1, Math.min(1, v.y / r)));
        let ph = Math.atan2(v.z, -v.x);
        if (ph < 0) ph += Math.PI * 2;
        const back = Math.exp(-(((ph - Math.PI * 1.5) / 0.06) ** 2));
        const low = Math.max(0, Math.min(1, (th - Math.PI * 0.45) / (thL - Math.PI * 0.45)));
        const k = 1 + 0.03 * back + low * (0.06 + 0.05 * Math.sin(ph * 11 + th * 3)) + (v.z < 0 ? low * 0.12 : 0);
        v.multiplyScalar(k);
        if (v.z < 0 && v.y < 0) v.y *= 1.2;
        pos.setXYZ(i, v.x, v.y, v.z * HAT_DEPTH);
      }
      shell.computeVertexNormals();
      g.add(mk(shell, mat));
      // the rolled rim: along the opening's two edges and over the crown
      const edge: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const a = k <= 12 ? phi0 : phi0 + phiL;
        const th = k <= 12 ? thL * (1 - k / 12) : thL * ((k - 12) / 12);
        edge.push(new THREE.Vector3(-0.13 * Math.cos(a) * Math.sin(th), 0.13 * Math.cos(th) * (th > Math.PI / 2 ? 1.2 : 1), 0.13 * Math.sin(a) * Math.sin(th) * HAT_DEPTH));
      }
      g.add(mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 48, 0.012, 8), mat));
      for (const c of g.children) c.position.add(new THREE.Vector3(0, -0.075, -0.012));
      break;
    }
    case 'flat': {
      const m = cloth(col, env, { roughness: 0.95 });
      const c = new THREE.SphereGeometry(1, 32, 16);
      c.scale(0.108, 0.05, 0.122);
      g.add(mk(c, m, [0, 0.008, 0.016]));
      const peak = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      peak.scale(0.088, 0.012, 0.068);
      g.add(mk(peak, m, [0, -0.014, 0.1], [0.12, 0, 0]));
      break;
    }
  }
  g.position.copy(seat);
  return g;
}

/** a flat strap laid over a body: points (chest space), width, the outward direction at each point */
function ribbon(pts: THREE.Vector3[], width: number, out: (p: THREE.Vector3) => THREE.Vector3) {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const n = out(p);
    const s = new THREE.Vector3().crossVectors(t, n).normalize().multiplyScalar(width / 2);
    pos.push(p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z);
    nor.push(n.x, n.y, n.z, n.x, n.y, n.z);
    if (i < pts.length - 1) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/**
 * The torso's surface in CHEST space (the sculpt's chest and belly ellipsoids; chest joint at figure y 1.30):
 * a point pushed out to the body's skin plus `off`, and its outward normal.
 */
function onTorso(girth: number, p: THREE.Vector3, off: number) {
  const W = girth;
  const C = { c: new THREE.Vector3(0, 0.038, -0.004), r: new THREE.Vector3(0.182 * W + 0.012, 0.158, 0.118 * W + 0.012) };
  const B = { c: new THREE.Vector3(0, -0.17, 0.004), r: new THREE.Vector3(0.152 * W + 0.014, 0.15, 0.1 * W + 0.016) };
  const E = p.y > -0.08 ? C : B;
  const d = p.clone().sub(E.c);
  const q = new THREE.Vector3(d.x / E.r.x, d.y / E.r.y, d.z / E.r.z);
  const l = Math.max(1e-4, q.length());
  const s = d.clone().divideScalar(l).add(E.c);
  const n = new THREE.Vector3(d.x / (E.r.x * E.r.x), d.y / (E.r.y * E.r.y), d.z / (E.r.z * E.r.z)).normalize();
  return { p: s.addScaledVector(n, off), n };
}

function strapAcross(girth: number, a: THREE.Vector3, b: THREE.Vector3, width: number, mat: THREE.Material, n = 24, off = 0.006) {
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const q = onTorso(girth, a.clone().lerp(b, i / n), off);
    pts.push(q.p);
    ns.push(q.n);
  }
  const geo = ribbon(pts, width, (p) => ns[pts.indexOf(p)] ?? new THREE.Vector3(0, 0, 1));
  return mk(geo, mat);
}

/** torso and neck props on the chest bone (chest space) */
function buildProps(kinds: PropKind[], girth: number, col: number, env?: THREE.Texture) {
  const g = new THREE.Group();
  const W = girth;
  for (const k of kinds) {
    switch (k) {
      case 'carrier': {
        const fab = cloth(col, env, { roughness: 0.85 });
        // the pouch on her front, the baby's head in a knit hat peeking over it
        const pouch = new THREE.SphereGeometry(1, 24, 16);
        pouch.scale(0.15, 0.17, 0.085);
        g.add(mk(pouch, fab, [0, -0.06, 0.118 * W + 0.06]));
        g.add(mk(new THREE.SphereGeometry(0.058, 20, 14), plainMaterial(R(0xecc6aa, 0.6, 'skin', { sheen: 0.3 }), 'live', env), [0, 0.1, 0.118 * W + 0.075]));
        const bh = new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        g.add(mk(bh, knit(0xe8b8c0, env), [0, 0.112, 0.118 * W + 0.072], [-0.3, 0, 0]));
        // the straps: over each shoulder, crossing on her back
        for (const s of [1, -1]) {
          g.add(strapAcross(W, new THREE.Vector3(s * 0.1, 0.17, 0.06), new THREE.Vector3(s * 0.11, 0.17, -0.06), 0.05, fab, 8));
          g.add(strapAcross(W, new THREE.Vector3(s * 0.11, 0.165, -0.06), new THREE.Vector3(-s * 0.13, -0.2, -0.11), 0.05, fab, 26));
          g.add(strapAcross(W, new THREE.Vector3(s * 0.1, 0.17, 0.06), new THREE.Vector3(s * 0.12, 0.06, 0.13), 0.05, fab, 8));
        }
        g.add(strapAcross(W, new THREE.Vector3(-0.15, -0.2, 0.0), new THREE.Vector3(0.15, -0.2, 0.0), 0.06, fab, 2));
        // the waist belt round the back
        const belt: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const a = Math.PI * (0.05 + 0.9 * (i / 24)) + Math.PI;
          belt.push(new THREE.Vector3(Math.cos(a) * 0.2, -0.22, Math.sin(a) * 0.15));
        }
        const bp: THREE.Vector3[] = [];
        const bn: THREE.Vector3[] = [];
        for (const p of belt) {
          const q = onTorso(W, p, 0.008);
          bp.push(q.p);
          bn.push(q.n);
        }
        g.add(mk(ribbon(bp, 0.07, (p) => bn[bp.indexOf(p)]), fab));
        break;
      }
      case 'carrierBack': {
        const fab = cloth(col, env, { roughness: 0.85 });
        // a padded pack on her back, the baby sat in it facing forward, his head over her right shoulder
        const pack = new THREE.SphereGeometry(1, 24, 16);
        pack.scale(0.16, 0.2, 0.1);
        g.add(mk(pack, fab, [0, 0.04, -0.118 * W - 0.09]));
        const babySkin = plainMaterial(R(0xecc6aa, 0.6, 'skin', { sheen: 0.3 }), 'live', env);
        // a pale blue snowsuit against the dark pack: a little person, read at a glance
        const suit = knit(0x9ab8e0, env);
        // the baby's body (a snowsuit) sat high in the pack, his head over her right shoulder, a bobble hat
        const bod = new THREE.SphereGeometry(1, 20, 14);
        bod.scale(0.1, 0.13, 0.085);
        g.add(mk(bod, suit, [-0.03, 0.2, -0.118 * W - 0.1]));
        const BH = { x: BABY.x, y: BABY.y, z: -0.118 * W + BABY.z };
        g.add(mk(new THREE.SphereGeometry(0.068, 20, 14), babySkin, [BH.x, BH.y, BH.z]));
        const bh = new THREE.SphereGeometry(0.071, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
        g.add(mk(bh, knit(0xe8b0bc, env), [BH.x, BH.y + 0.01, BH.z], [0.15, 0, 0.1]));
        g.add(mk(new THREE.SphereGeometry(0.026, 12, 8), cloth(0xf4f0e8, env, { roughness: 1, sheen: 1 }), [BH.x + 0.007, BH.y + 0.085, BH.z + 0.005]));
        // his legs dangling out of the pack's leg holes, either side
        for (const sx of [1, -1]) {
          const leg = new THREE.CapsuleGeometry(0.03, 0.09, 4, 10);
          g.add(mk(leg, suit, [sx * 0.15, -0.12, -0.118 * W - 0.08], [0.2, 0, sx * 0.5]));
        }
        // his mittens on the pack's rim
        for (const sx of [1, -1]) g.add(mk(new THREE.SphereGeometry(0.026, 10, 8), suit, [sx * 0.11, 0.22, -0.118 * W - 0.075]));
        for (const sx of [1, -1]) {
          g.add(strapAcross(W, new THREE.Vector3(sx * 0.1, 0.15, -0.09), new THREE.Vector3(sx * 0.11, 0.17, 0.06), 0.05, fab, 10, 0.008));
          g.add(strapAcross(W, new THREE.Vector3(sx * 0.11, 0.16, 0.06), new THREE.Vector3(sx * 0.12, -0.05, 0.13), 0.05, fab, 10, 0.006));
        }
        break;
      }
      case 'lanyard': {
        const m = cloth(col, env, { roughness: 0.6 });
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 30; i++) {
          const a = Math.PI * 2 * (i / 30) * 0.5 + Math.PI;
          pts.push(new THREE.Vector3(Math.cos(a) * 0.068, 0.2 - Math.sin(a) * 0.004, Math.sin(a) * 0.06 - 0.016));
        }
        g.add(mk(ribbon(pts, 0.016, (p) => p.clone().setY(0).normalize()), m));
        for (const s of [1, -1]) {
          const a = new THREE.Vector3(s * 0.068, 0.2, -0.016);
          g.add(strapAcross(W, a, new THREE.Vector3(s * 0.01, -0.06, 0.13), 0.016, m, 12, 0.004));
        }
        const badge = new THREE.BoxGeometry(0.06, 0.085, 0.004);
        g.add(mk(badge, new THREE.MeshPhysicalMaterial({ color: 0xf0eee6, roughness: 0.3, clearcoat: 0.8, envMap: env ?? null, envMapIntensity: 0.2 }), [0, -0.1, 0.118 * W + 0.03], [-0.2, 0, 0]));
        break;
      }
      case 'scarf': {
        const tex = stripesTexture(col, 0x2a2a30);
        tex.repeat.set(1, 6);
        const m = cloth(0xffffff, env, { map: tex, roughness: 0.95, sheen: 0.8 });
        const ring = new THREE.TorusGeometry(0.075, 0.03, 12, 32);
        ring.rotateX(Math.PI / 2 - 0.25);
        g.add(mk(ring, m, [0, 0.2, -0.01]));
        const end = new THREE.BoxGeometry(0.075, 0.34, 0.016, 1, 6, 1);
        end.translate(0, -0.17, 0);
        const e1 = mk(end, m, [0.035, 0.19, 0.118 * W + 0.02], [0.08, 0, 0.04]);
        const e2 = mk(end.clone(), m, [-0.04, 0.17, -0.118 * W - 0.025], [-0.12, 0, -0.06]);
        g.add(e1, e2);
        break;
      }
      case 'backpack': {
        const m = cloth(col, env, { roughness: 0.8, sheen: 0.3 });
        // (sweep 7: an ellipsoid read as a flat dark oval on his back in the walk) a pack: a soft rounded body, a front
        // pocket a shade darker, a grab loop on top; the straps over the shoulders
        const B = BACKPACK;
        const zb = -0.118 * W - 0.005 - B.body[2] / 2;
        g.add(mk(new RoundedBoxGeometry(B.body[0], B.body[1], B.body[2], 4, B.round), m, [0, B.y, zb]));
        const mp = cloth(new THREE.Color(col).multiplyScalar(0.72).getHex(), env, { roughness: 0.82, sheen: 0.25 });
        g.add(mk(new RoundedBoxGeometry(B.pocket[0], B.pocket[1], B.pocket[2], 3, B.pocket[2] * 0.4), mp, [0, B.y - B.body[1] / 2 + B.pocket[1] / 2 + 0.035, zb - B.body[2] / 2 - B.pocket[2] / 2 + 0.006]));
        g.add(mk(new THREE.TorusGeometry(0.03, 0.007, 6, 16, Math.PI), mp, [0, B.y + B.body[1] / 2 - 0.006, zb]));
        for (const s of [1, -1]) g.add(strapAcross(W, new THREE.Vector3(s * 0.09, 0.15, -0.09), new THREE.Vector3(s * 0.11, 0.17, 0.08), 0.045, m, 10, 0.008));
        break;
      }
      case 'hivis': {
        const m = new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, roughness: 0.22, metalness: 0.4, clearcoat: 0.5, envMap: env ?? null, envMapIntensity: 0.5 });
        for (const y of [-0.06]) {
          const pts: THREE.Vector3[] = [];
          const ns: THREE.Vector3[] = [];
          for (let i = 0; i <= 48; i++) {
            const a = (i / 48) * Math.PI * 2;
            const q = onTorso(W, new THREE.Vector3(Math.cos(a) * 0.3, y, Math.sin(a) * 0.3), 0.004);
            pts.push(q.p);
            ns.push(q.n);
          }
          g.add(mk(ribbon(pts, 0.05, (p) => ns[pts.indexOf(p)]), m));
        }
        for (const s of [1, -1]) {
          g.add(strapAcross(W, new THREE.Vector3(s * 0.09, 0.18, 0.08), new THREE.Vector3(s * 0.09, -0.04, 0.13), 0.045, m, 12, 0.006));
          g.add(strapAcross(W, new THREE.Vector3(s * 0.09, 0.18, -0.08), new THREE.Vector3(s * 0.09, -0.04, -0.13), 0.045, m, 12, 0.006));
        }
        break;
      }
      case 'hood': {
        const m = cloth(col, env, { roughness: 0.95, sheen: 0.5 });
        const hood = new THREE.TorusGeometry(0.11, 0.05, 12, 24, Math.PI * 1.25);
        hood.rotateX(Math.PI / 2);
        hood.rotateY(-Math.PI * 0.125 + Math.PI);
        hood.scale(1.05, 0.8, 0.85);
        g.add(mk(hood, m, [0, 0.16, -0.035], [0.35, 0, 0]));
        break;
      }
      case 'epaulettes': {
        const m = cloth(col, env, { roughness: 0.8 });
        for (const s of [1, -1]) g.add(mk(new THREE.BoxGeometry(0.06, 0.012, 0.11), m, [s * 0.14 * W, 0.155, -0.015], [0, 0, s * -0.2]));
        break;
      }
    }
  }
  return g;
}

// ====================================================================== the card (two-sided stock)
/** where the seat number sits on the card's back (canvas px of the 256 × 192 back) */
const STENCIL_BOX = { x: 16, y: 150, w: 228, h: 34 };
/** the card's stencilled back (a canvas per seat; plain stencil caps, as card stunts print them) */
function stencilTexture(text: string, back: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = '#' + back.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 256, 192);
  // paper fibre
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 1.3) * 256;
    const y = hash(i * 2.7 + 1) * 192;
    g.fillStyle = `rgba(${hash(i) < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + hash(i * 3.1) * 0.04})`;
    g.fillRect(x, y, 1 + hash(i * 5.1) * 3, 1);
  }
  // the stencilled seat number in the bottom-right corner, laid out inside its box (kit/fit.ts)
  g.fillStyle = 'rgba(40,40,44,0.78)';
  const r = fitText(g, text, STENCIL_BOX, { id: 'shut/people/stencil', family: 'Martian Mono', weight: 700, maxSize: 15, minSize: 8, align: 'right', valign: 'bottom', maxLines: 1, padding: 2 });
  drawFitted(g, r);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface CardColors {
  front: string | number;
  back: string | number;
}
const hexOf = (c: string | number) => (typeof c === 'number' ? c : parseInt(c.replace('#', ''), 16));

/** one stunt card: a bowed sheet of matte stock, its front (+Z) and back colours, the seat stencilled on the back */
export class SdCard {
  readonly mesh: THREE.Mesh;
  readonly front: THREE.MeshPhysicalMaterial;
  readonly back: THREE.MeshPhysicalMaterial;
  constructor(colors: CardColors, seat: [number, number, number] | null, env?: THREE.Texture) {
    const geo = new THREE.BoxGeometry(CARD.w, CARD.h, CARD.t, 12, 8, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (CARD.w / 2);
      p.setZ(i, p.getZ(i) + CARD.bow * (1 - u * u));
    }
    geo.computeVertexNormals();
    const paper = (hex: number, map?: THREE.Texture) => {
      const m = new THREE.MeshPhysicalMaterial({ color: map ? 0xffffff : lin(hex), map: map ?? null, roughness: 0.82, sheen: 0.25, sheenRoughness: 0.4, sheenColor: 0xffffff });
      if (env) {
        m.envMap = env;
        m.envMapIntensity = 0.04;
      }
      return m;
    };
    const fh = hexOf(colors.front);
    const bh = hexOf(colors.back);
    this.front = paper(fh);
    this.back = paper(bh, seat ? stencilTexture(D_PEOPLE.stencil(...seat), bh) : undefined);
    const edge = paper(0xdcd6c8);
    // BoxGeometry groups: +x, -x, +y, -y, +z (front), -z (back)
    this.mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, this.front, this.back]);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  setFront(c: string | number) {
    this.front.color.copy(lin(hexOf(c)));
  }
}

// ====================================================================== the phone
function buildPhone(env?: THREE.Texture) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.008), new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.25, clearcoat: 1, envMap: env ?? null, envMapIntensity: 0.3 }));
  g.add(body);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), toneMapped: true });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 12), ledMat);
  led.position.set(0.022, 0.06, 0.0042);
  g.add(led);
  return { g, ledMat, led };
}

// ====================================================================== the person
/**
 * one hand to a world point: a fist bump, a point at someone, a hand on a mitten, a dad's hand round his child's
 * shin. When that hand was holding the card, it travels from its place on the card's edge to the point along an arc
 * as `amt` goes 0 → 1 (the caller eases amt; the fingers re-shape on the way) instead of dropping to the person's
 * side and swinging up (the polish pass: that read as robotic). hand 'point': the forefinger's tip lands on `at`.
 */
export interface Reach {
  side: 'L' | 'R';
  at: THREE.Vector3Like;
  amt: number;
  hand?: 'fist' | 'open' | 'grip' | 'point';
  /** fingers' and palm's world directions (default: the fist's knuckles toward the point) */
  fing?: THREE.Vector3Like;
  palm?: THREE.Vector3Like;
}

export interface SdPose {
  /** a seat of A's map (SEATS index): places and turns the person there (standing on its tread in front of it at
   *  sit 0, on the pan at sit 1); pos and yaw then add an offset (m, world) and a turn */
  seat?: number;
  pos?: THREE.Vector3Like;
  yaw?: number;
  scale?: number;
  sit?: number;
  card?: number;
  cardFlip?: number;
  cardOn?: boolean;
  look?: THREE.Vector3Like | null;
  lookAmt?: number;
  turn?: number;
  laugh?: number;
  talk?: number;
  point?: number;
  /** one hand reaches to a world point (a fist bump across the aisle, a hand on a shoulder): the card stays in the
   *  other hand. side 'L' | 'R'; amt 0..1; hand 'fist' (default) | 'open'; the fist's knuckles land on `at` */
  reach?: Reach | Reach[];
  /** mum (a baby on her back): 0..1 her right hand goes up to his mitten over her shoulder (the card in her left) */
  baby?: number;
  torch?: number;
  torchOn?: number;
  walk?: number;
  lean?: number;
  sway?: number;
  nod?: number;
  tilt?: number;
  seed?: number;
  frameT?: number;
  visible?: boolean;
  /** dad only: the child on his shoulders */
  child?: { card?: number; laugh?: number; look?: THREE.Vector3Like | null };
}

export interface SdPersonOpts {
  variant?: number;
  env?: THREE.Texture;
  card?: CardColors;
  /** the seat stencilled on the card's back [sec, row, seat] (null: none) */
  seat?: [number, number, number] | null;
  /** a real spotlight from the phone's torch (heroes near the lens only) */
  torchLight?: boolean;
  /** dad: a child on his shoulders (default true) */
  shoulders?: boolean;
}

/** the baby's head on a mum's back (chest space; z from the back of her jumper) */
const BABY = { x: -0.075, y: 0.39, z: -0.07 };
/** where the child sits on a dad's shoulders (neck-local m): low on the base of his neck, behind his head */
const SHOULDERS = { x: 0, y: 0.07, z: -0.09 };
/** how wide her legs straddle his neck (rad): wide enough that from behind they splay out over his shoulders */
const CHILD_SPREAD = 0.72;
/**
 * a dad's hands round the shins of the child on his shoulders: how far down her shin he grips (m from the knee), and
 * his arms' elbow direction for it (an ArmMix of poses defined on both sides: 'shrug' points the elbow down and
 * a little out, its shoulders up a touch under her weight; 'hold' out and down). With the rest
 * pose's elbow (back) the solve swung both elbows out sideways at shoulder height, upper arms level like wings, 5 cm
 * into both neighbours in the quarter's row (sweep 7)
 */
const DAD_GRIP = { shin: 0.16, arms: { shrug: 0.6, hold: 0.4 } as ArmMix };
/** how far in front of the card's face the palm rides (m, at adult scale) */
const HOLD_PALM = 0.027;
/** how much a held card's arms take the 'hold' arms' elbow (out and down) over the rest pose's (back): 0..1 */
const HOLD_ARMS = 1;
/** a reach that leaves the card's edge rises in an arc: this far up and this far out from the chest at mid-move (m) */
const REACH_ARC = { up: 0.07, out: 0.05 };
/** a hand shape part-way between two (the fingers re-shaping as the hand travels) */
const mixShape = (a: HandShape, b: HandShape, k: number): HandShape => ({
  curl: a.curl.map((c, i) => c + (b.curl[i] - c) * k) as HandShape['curl'],
  thumb: a.thumb + (b.thumb - a.thumb) * k,
  spread: a.spread + (b.spread - a.spread) * k,
  thumbIn: a.thumbIn + (b.thumbIn - a.thumbIn) * k,
});
/** the hand flat on a card's back by its edge: fingers nearly straight along it (the ring and pinky least, or their
 *  tips dig in), the thumb lying out along the card toward its edge (curled in, its tip went through the card) */
const HOLD_SHAPE: HandShape = { curl: [0.12, 0.13, 0.08, 0.05], thumb: 0.12, spread: 0.08, thumbIn: -0.25 };
const PHONE_SHAPE: HandShape = { curl: [0.55, 0.62, 0.7, 0.75], thumb: 0.4, spread: 0.0, thumbIn: 0.6 };

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

let personN = 0;

export class SdPerson {
  readonly group = new THREE.Group();
  readonly role: SdRole;
  readonly variant: number;
  readonly def: SdRoleDef;
  readonly ready: Promise<void>;
  readonly al: AlPerson;
  readonly card: SdCard;
  readonly phone: ReturnType<typeof buildPhone>;
  torchLight: THREE.SpotLight | null = null;
  /** the child on a dad's shoulders */
  child: SdPerson | null = null;
  private seed: number;
  private cardHolder = new THREE.Group();
  private girth = 1;
  /** the baby's head on a mum's back (chest space), when she carries one */
  private babyAt: THREE.Vector3 | null = null;

  constructor(role: SdRole, o: SdPersonOpts = {}) {
    this.role = role;
    this.variant = o.variant ?? 0;
    this.def = roleDef(role, this.variant);
    this.seed = 1.7 + personN++ * 2.31 + this.variant * 0.77;
    const d = this.def;
    this.al = new AlPerson(d.body[0], { mode: 'live', variant: d.body[1], env: o.env });
    this.group.add(this.al.group);
    this.card = new SdCard(o.card ?? { front: SD.cardRed, back: SD.cardWhite }, o.seat === undefined ? null : o.seat, o.env);
    this.cardHolder.add(this.card.mesh);
    this.group.add(this.cardHolder);
    this.phone = buildPhone(o.env);
    this.group.add(this.phone.g);
    if (o.torchLight) {
      const L = new THREE.SpotLight(new THREE.Color(SD.torch), 0, 18, 0.7, 0.7, 1.6);
      L.position.set(0.022, 0.06, 0.01);
      L.target.position.set(0.022, 0.06, 1);
      this.phone.g.add(L, L.target);
      this.torchLight = L;
    }
    const head = d.head[0] !== d.body[0] || d.head[1] !== d.body[1] ? new AlPerson(d.head[0], { mode: 'live', variant: d.head[1], env: o.env }) : null;
    if (role === 'dad' && o.shoulders !== false) {
      this.child = new SdPerson('kid', { variant: this.variant + 1, env: o.env, card: o.card, seat: null });
      this.group.add(this.child.group);
    }
    // the present-day body (sculpted over the rig; baked, else meshed in workers)
    const geos = Promise.all([sdPieceGeometry(this.def.sd, 'body'), sdPieceGeometry(this.def.sd, 'arms')]);
    this.ready = Promise.all([this.al.ready, head?.ready, this.child?.ready, geos]).then(([, , , g]) => this.dress(head, o.env, g));
  }

  /** after the sculpts load: swap the head, retint every surface to this role's clothes and skin, add the hat and props */
  private dress(donor: AlPerson | null, env: THREE.Texture | undefined, geos: [THREE.BufferGeometry, THREE.BufferGeometry]) {
    const P = this.al.parts!;
    const d = this.def;
    const spec = specFor(d.body[0], d.body[1]);
    this.girth = spec.body.girth;
    // the stature (AlPerson scales by its role's; ours replaces it)
    const k = d.stature / 1.78;
    P.root.scale.setScalar(k);
    this.al.height = d.stature;
    // ---- the head: the donor's face and hair on this body (a no-op when they're the same sculpt)
    if (donor?.parts) {
      const DP = donor.parts;
      const mine = P.head.children.filter((c) => c !== P.hat);
      for (const c of mine) P.head.remove(c);
      const theirs = DP.head.children.filter((c) => c !== DP.hat);
      for (const c of theirs) P.head.add(c);
    }
    if (P.hat) P.head.remove(P.hat);
    P.head.scale.setScalar(HEAD_SCALE * (d.headScale ?? 1));
    // ---- the materials
    const headSpec = specFor(d.head[0], d.head[1]);
    const headLook = lookFor(d.head[0], d.head[1]);
    const skin = R(d.skin, 0.74, 'skin', { sheen: 0.1, coat: 0, cav: 0.45 });
    const crease: RegionLook = { ...skin, live: lin(d.skin).multiplyScalar(0.78).getHex(THREE.SRGBColorSpace), cav: 0.6 };
    const female = headSpec.face.female;
    const headMat = peopleMaterial({ regions: [skin, female ? WARDROBE.lipsWoman : WARDROBE.lips, WARDROBE.inner, WARDROBE.teeth, WARDROBE.lash, WARDROBE.sclera, WARDROBE[headLook.iris], crease], mode: 'live', env });
    // present-day hair is matte and loose: fuzz with strand noise (the 'fur' medium), never No. 16's oiled comb grooves
    const hairL = R(d.hair, 0.88, 'fur', { coat: 0, sheen: 0.25, cav: 0.7 });
    const hairMat = peopleMaterial({ regions: [hairL, { ...hairL, rough: 0.92 }], mode: 'live', env, part: headSpec.face.part });
    const browMat = peopleMaterial({ regions: [{ ...hairL, medium: 'fur', coat: 0, rough: 0.8, sheen: 0.2 }], mode: 'live', env });
    const lidMat = peopleMaterial({ regions: [skin, WARDROBE.lash], mode: 'live', env });
    const w = d.wear;
    // the body's regions (sd-people-sculpt.ts › SD BODIES): skin, the top, its trim (rib, cuffs, collar, zip: a
    // shade darker unless named), the layer under it, scarf stripe A / the tie, trousers, shoes, stripe B / hi-vis
    const topL = WEAR[w.jacket];
    const trimL: RegionLook = w.trim ? WEAR[w.trim] : { ...topL, live: lin(topL.live).multiplyScalar(0.62).getHex(THREE.SRGBColorSpace) };
    const body = [skin, topL, trimL, WEAR[w.shirt ?? 'knitCream'], WEAR[w.tie ?? 'knitNavy'], WEAR[w.trousers], WEAR[w.shoes], WEAR[w.extra ?? 'knitCream']];
    const bodyMat = peopleMaterial({ regions: body, mode: 'live', env });
    // a cold night: some people wear gloves (dark knit or fleece; sweep 8: at three in four the march's raised hands read as black shapes)
    const gloved = d.gloves ?? hash(this.seed * 4.7) < 0.3;
    const handMat = gloved ? plainMaterial(R(GLOVES[Math.floor(hash(this.seed * 6.1) * GLOVES.length)], 0.96, 'wool', { sheen: 0.35 }), 'live', env) : plainMaterial({ ...skin, rough: 0.78 }, 'live', env);
    for (const sd of ['L', 'R'] as const) P.handRig[sd].root.scale.setScalar(HAND_K);
    // body and arms: the skinned meshes directly under the root
    // swap the rig's 1920s body and sleeves for the present-day ones (same bones, same bind pose)
    const skinned = P.root.children.filter((c) => (c as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh[];
    if (skinned[0]) skinned[0].geometry = geos[0];
    if (skinned[1]) skinned[1].geometry = geos[1];
    for (const c of skinned) c.material = bodyMat;
    // No. 16's rigs come with their props in the right hand (the photographer bodies' flash pan, the friend's hanky, a
    // megaphone): nobody here carries one but their card (sweep 7, the collision probe: the dad's and every
    // photographer-bodied fan's flash pan, dressed as a glove, stuck up out of the right hand and through the cards)
    for (const s of ['L', 'R'] as const) {
      const sdOwned = (o: THREE.Object3D) => {
        let k = false;
        o.traverse((c) => (k ||= !!c.userData.sdProp));
        return k;
      };
      for (const c of [...P.hand[s].children]) if (c !== P.handRig[s].root && !sdOwned(c)) P.hand[s].remove(c);
    }
    for (const s of ['L', 'R'] as const) P.hand[s].traverse((o) => ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).userData.sdProp ? ((o as THREE.Mesh).material = handMat) : null));
    // the head's meshes: count materials (the head and its six mouths share one; brows two; lids two; the hair one)
    const headG = P.head.children[0];
    const counts = new Map<THREE.Material, number>();
    headG.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) counts.set(m.material as THREE.Material, (counts.get(m.material as THREE.Material) ?? 0) + 1);
    });
    let headOrig: THREE.Material | null = null;
    for (const [m, n] of counts) if (n >= 6) headOrig = m;
    headG.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.material === headOrig) m.material = headMat;
      else if (counts.get(m.material as THREE.Material) === 1) m.material = hairMat;
      else if (m.parent === headG) m.material = browMat;
      else m.material = lidMat;
    });
    // ---- hat and props
    const hat = buildHat(d.hat, d.hat === 'hood' ? WEAR[w.jacket].live : (d.hatColor ?? 0x222222), env);
    if (hat) P.head.add(hat);
    const props = buildProps(d.props, this.girth, d.propColor ?? 0x333333, env);
    if (d.props.includes('carrierBack')) this.babyAt = new THREE.Vector3(BABY.x, BABY.y, -0.118 * this.girth + BABY.z);
    P.chest.add(props);
    if (d.props.includes('hood')) {
      // the hood takes the jumper's colour
      props.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry.type === 'TorusGeometry') m.material = cloth(WEAR[w.jacket].live, env, { roughness: 0.95, sheen: 0.5 });
      });
    }
  }

  private sf = {} as SeatFrame;
  /** a pose with `seat` resolved to pos and yaw (the group's parent is the world) */
  private atSeat(pose: SdPose): SdPose {
    const f = seatFrame(pose.seat!, this.sf.pos ? this.sf : undefined);
    this.sf = f;
    const k = (this.def.stature / 1.78) * (pose.scale ?? 1);
    const sit = sstep(0, 1, pose.sit ?? 0);
    // standing: the feet on the tread in front of the seat; seated: the hips over the pan, 9 cm above it
    const stand = f.foot.clone();
    const seated = f.pos.clone().addScaledVector(f.facing, 0.03);
    seated.y = f.pos.y + 0.09 - 0.5 * k;
    const p = stand.lerp(seated, sit);
    if (pose.pos) p.add(new THREE.Vector3(pose.pos.x, pose.pos.y, pose.pos.z));
    return { ...pose, pos: p, yaw: SEATS.yaw[pose.seat!] + (pose.yaw ?? 0) };
  }

  /** the card's centre and orientation in CHEST space for a height 0 (lap) … 1 (face) … 1.5 (overhead) */
  private holdFrame(h: number, out: { p: THREE.Vector3; tilt: number }) {
    const H = HOLD;
    const a = h <= 0.5 ? H.lap : h <= 1 ? H.chest : H.face;
    const b = h <= 0.5 ? H.chest : h <= 1 ? H.face : H.over;
    const u = h <= 0.5 ? h / 0.5 : h <= 1 ? (h - 0.5) / 0.5 : Math.min(1, (h - 1) / 0.5);
    const e = u * u * (3 - 2 * u);
    out.p.set(0, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e);
    // on the lap the card lies nearly flat (its front facing up and out); held, it stands upright
    out.tilt = h < 0.5 ? (1 - sstep(0.05, 0.5, h)) * 1.25 : 0;
    return out;
  }

  /** pose everything for time t (pure) */
  update(t: number, poseIn: SdPose = {}) {
    const P = this.al.parts;
    this.group.visible = poseIn.visible !== false;
    if (!P || !this.group.visible) return;
    const pose = poseIn.seat === undefined ? poseIn : this.atSeat(poseIn);
    const seed = pose.seed ?? this.seed;
    const laugh = pose.laugh ?? 0;
    const talk = pose.talk ?? 0;
    const turn = pose.turn ?? 0;
    const shake = laugh * haAt(t, seed);
    const base = {
      pos: pose.pos,
      yaw: pose.yaw,
      scale: pose.scale,
      sit: pose.sit ?? 0,
      walk: pose.walk,
      lean: (pose.lean ?? 0) + laugh * (-0.06 + shake * LAUGH_HA.lean),
      sway: pose.sway ?? 0,
      twist: turn * 0.9 + talk * 0.35,
      nod: (pose.nod ?? 0) - laugh * 0.28 + shake * LAUGH_HA.nod * laugh,
      tilt: (pose.tilt ?? 0) + laugh * 0.08,
      turn: turn * 0.8 + talk * 0.5,
      look: pose.look,
      lookAmt: pose.lookAmt,
      smile: 0.6 + laugh * 0.4,
      hatOn: false,
      frameT: pose.frameT,
      arms: { rest: 1 } as ArmPose | ArmMix,
    };
    // first pass: the body (so the chest's world frame is known), arms at rest
    this.al.update(t, base);
    // ---- the card's frame in chest space, then world
    const cardOn = pose.cardOn !== false;
    const torch = clamp01(pose.torch ?? 0);
    const point = clamp01(pose.point ?? 0);
    const h = pose.card ?? 0;
    const hf = this.holdFrame(h, { p: new THREE.Vector3(), tilt: 0 });
    const bob = Math.sin((t + seed) * 1.7) * 0.006 + Math.sin((t + seed * 2) * 3.1) * 0.003;
    hf.p.y += bob * sstep(0.3, 0.8, h);
    P.chest.updateMatrixWorld(true);
    const chestW = P.chest.matrixWorld;
    const chestQ = P.chest.getWorldQuaternion(new THREE.Quaternion());
    // a hand of per-person tilt so the light glints differently on every card
    const tiltZ = (hash(seed * 3.3) - 0.5) * 0.12;
    const tiltX = (hash(seed * 5.1) - 0.5) * 0.08 - hf.tilt;
    const flip = clamp01(pose.cardFlip ?? 0);
    const cq = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, flip * Math.PI, tiltZ, 'YXZ'));
    const cardQ = chestQ.clone().multiply(cq);
    // hands come off the card for the torch (right) and the point (right); the card is one-handed then
    // the hands' other jobs: the right hand's torch / point / talk, and any reaches (each side's share 0..1)
    const reaches: Reach[] = (pose.reach ? (Array.isArray(pose.reach) ? pose.reach : [pose.reach]) : []).filter((r) => r.amt > 0.001);
    // mum: her right hand up to the baby's mitten over her right shoulder
    if (this.babyAt && (pose.baby ?? 0) > 0.001) {
      const m = this.babyAt.clone().add(new THREE.Vector3(-0.07, -0.12, 0.05)).applyMatrix4(chestW);
      reaches.push({ side: 'R', at: m, amt: pose.baby!, hand: 'open', fing: new THREE.Vector3(0, 1, -0.3).applyQuaternion(chestQ), palm: new THREE.Vector3(0, 0, -1).applyQuaternion(chestQ) });
    }
    // a dad with no card: the child on his shoulders first (her seat is his neck), then his hands round her shins
    if (this.child && pose.cardOn === false) {
      this.placeChild(t, pose, seed);
      const CP = this.child.al.parts;
      if (CP) {
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(chestQ);
        for (const sd of ['L', 'R'] as const) {
          const shin = CP.shin[sd].localToWorld(new THREE.Vector3(0, -DAD_GRIP.shin, 0));
          const inward = new THREE.Vector3(sd === 'L' ? -1 : 1, 0, 0).applyQuaternion(chestQ);
          reaches.push({ side: sd, at: shin, amt: 1, hand: 'grip', fing: inward.addScaledVector(fwd, -0.3), palm: fwd.clone().negate() });
        }
      }
    }
    const busy = { L: 0, R: Math.max(torch, point, talk) };
    for (const r of reaches) busy[r.side] = Math.max(busy[r.side], r.amt);
    const cardPos = hf.p.clone().applyMatrix4(chestW);
    this.cardHolder.visible = cardOn;
    // the card lives in the group's parent space: convert world → group-local
    this.group.updateMatrixWorld(true);
    const inv = _m.copy(this.group.matrixWorld).invert();
    const gq = this.group.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.cardHolder.position.copy(cardPos).applyMatrix4(inv);
    this.cardHolder.quaternion.copy(gq).multiply(cardQ);
    const sc = this.group.getWorldScale(_v);
    this.cardHolder.scale.setScalar(1 / sc.x);
    // ---- the hands on the card's side edges: palms toward the holder, fingers up, thumbs round behind
    const cX = new THREE.Vector3(1, 0, 0).applyQuaternion(cardQ);
    const cY = new THREE.Vector3(0, 1, 0).applyQuaternion(cardQ);
    const cZ = new THREE.Vector3(0, 0, 1).applyQuaternion(cardQ);
    const ik: NonNullable<Parameters<AlPerson['update']>[1]>['ik'] = {};
    const ws = this.group.getWorldScale(_v).x * (this.def.stature / 1.78);
    /** where each hand holds the card (a reach from that hand starts there) */
    const holdAt: { L?: { w: THREE.Vector3; fing: THREE.Vector3; palm: THREE.Vector3 }; R?: { w: THREE.Vector3; fing: THREE.Vector3; palm: THREE.Vector3 } } = {};
    if (cardOn && h > 0.02) {
      for (const s of ['L', 'R'] as const) {
        const sx = s === 'L' ? 1 : -1;
        // the edge point: inset from the side edge, a little below the middle; the palm flat on the card's BACK (the
        // holder's side), so the stunt face stays clear and from the field the hands hide behind the card (they were
        // pressed flat on its front, fingers spread, like jazz hands: the polish pass)
        const at = cardPos.clone().addScaledVector(cX, sx * (CARD.w / 2 - 0.035 * ws)).addScaledVector(cY, -0.03 * ws).addScaledVector(cZ, -(CARD.t / 2 + HOLD_PALM * ws));
        const fing = cY.clone().multiplyScalar(0.85).addScaledVector(cX, -sx * 0.45).normalize();
        const palm = cZ.clone();
        const w = this.al.wristFor(s, 'palm', at, fing, palm);
        if (h > 0.25) holdAt[s] = { w, fing, palm };
        if (busy[s] > 0.999) continue;
        if (s === 'L') {
          ik.L = w;
          ik.fingL = fing;
          ik.palmL = palm;
          ik.wL = sstep(0.0, 0.25, h) * (1 - busy.L);
        } else {
          ik.R = w;
          ik.fingR = fing;
          ik.palmR = palm;
          ik.wR = sstep(0.0, 0.25, h) * (1 - busy.R);
        }
      }
    }
    // ---- the right hand's other jobs: the phone overhead, the point at their own chest, the talker's gesture
    // (a card held up takes the 'hold' arms' elbow direction, out and DOWN: the rest pose's elbow points back, and
    // with the hands up in front of the face the solve swung the elbows straight out sideways, forearms level, like
    // chicken wings from the front: the polish pass; HOLD_ARMS scales it)
    const holdK = cardOn ? HOLD_ARMS * sstep(0.0, 0.25, h) : 0;
    const arms: ArmMix = holdK > 0 ? { rest: 1 - holdK, hold: holdK } : this.child && pose.cardOn === false ? { ...DAD_GRIP.arms } : { rest: 1 };
    const hands: { L?: HandShape; R?: HandShape } = {};
    if (torch > 0.001) {
      const up = new THREE.Vector3(-0.16, 0.62, 0.22).applyMatrix4(chestW);
      const lo = new THREE.Vector3(-0.15, -0.25, 0.18).applyMatrix4(chestW);
      const at = lo.lerp(up, sstep(0, 1, torch));
      const fing = new THREE.Vector3(0, 1, 0.15).normalize();
      const palm = new THREE.Vector3(0, 0, -1).applyQuaternion(chestQ);
      ik.R = this.al.wristFor('R', 'grip', at, fing, palm);
      ik.fingR = fing;
      ik.palmR = palm;
      ik.wR = 1;
      hands.R = PHONE_SHAPE;
    } else if (point > 0.001) {
      const chestPt = new THREE.Vector3(0.02, 0.08, 0.118 * this.girth + 0.035).applyMatrix4(chestW);
      const away = new THREE.Vector3(-0.2, -0.2, 0.36).applyMatrix4(chestW);
      const at = away.lerp(chestPt, sstep(0, 1, point));
      const fing = new THREE.Vector3(0.15, 0.1, -1).applyQuaternion(chestQ).normalize();
      const palm = new THREE.Vector3(1, 0, 0).applyQuaternion(chestQ);
      ik.R = this.al.wristFor('R', 'tip', at, fing, palm);
      ik.fingR = fing;
      ik.palmR = palm;
      ik.wR = sstep(0, 0.5, point);
      hands.R = HAND_SHAPES.point;
    } else if (talk > 0.001) {
      arms.present = talk;
      arms.rest = (1 - talk) * (1 - holdK);
      if (holdK > 0) arms.hold = (1 - talk) * holdK;
    }
    for (const reach of reaches) {
      const S = reach.side;
      const tgt = new THREE.Vector3(reach.at.x, reach.at.y, reach.at.z);
      const sh = new THREE.Vector3(S === 'L' ? 0.17 : -0.17, 0.16, 0).applyMatrix4(chestW);
      const dir = tgt.clone().sub(sh).normalize();
      // a fist: the knuckles on the point (the grip a fist's half-depth behind it); a grip, an open hand or a pointing
      // fingertip: on it
      const at = reach.hand === 'grip' || reach.hand === 'open' || reach.hand === 'point' ? tgt : tgt.clone().addScaledVector(dir, -0.045 * ws);
      let fing = reach.fing ? new THREE.Vector3(reach.fing.x, reach.fing.y, reach.fing.z).normalize() : dir.clone();
      let palm = reach.palm ? new THREE.Vector3(reach.palm.x, reach.palm.y, reach.palm.z).normalize() : new THREE.Vector3(0, -1, 0).addScaledVector(dir, -dir.y).normalize();
      const shape = reach.hand === 'open' ? HAND_SHAPES.open : reach.hand === 'grip' ? HAND_SHAPES.grip : reach.hand === 'point' ? HAND_SHAPES.point : HAND_SHAPES.fist;
      let w = this.al.wristFor(S, reach.hand === 'open' ? 'palm' : reach.hand === 'point' ? 'tip' : 'grip', at, fing, palm);
      let k = sstep(0, 1, reach.amt);
      const from = holdAt[S];
      if (from) {
        // from the card's edge to the point along an arc, the arm on the IK the whole way (never via the rest pose)
        // (amt may overshoot 1 a touch: the hand carries past the point and settles)
        const e = Math.max(0, reach.amt);
        const lift = Math.sin(Math.PI * e);
        const outV = new THREE.Vector3(S === 'L' ? 1 : -1, 0, 0.6).applyQuaternion(chestQ).normalize();
        w = from.w.clone().lerp(w, e).add(new THREE.Vector3(0, REACH_ARC.up * lift * ws, 0)).addScaledVector(outV, REACH_ARC.out * lift * ws);
        fing = from.fing.clone().lerp(fing, e).normalize();
        palm = from.palm.clone().lerp(palm, e).normalize();
        k = 1;
        hands[S] = mixShape(HOLD_SHAPE, shape, sstep(0.1, 0.7, e));
      } else {
        hands[S] = shape;
      }
      if (S === 'L') {
        ik.L = w;
        ik.fingL = fing;
        ik.palmL = palm;
        ik.wL = k;
      } else {
        ik.R = w;
        ik.fingR = fing;
        ik.palmR = palm;
        ik.wR = k;
      }
    }
    // the free left hand rests if there's no card up
    const pose2 = { ...base, arms, ik, hands: undefined };
    this.al.update(t, pose2);
    // hand shapes: the holding grip, the phone grip (set after the solve, through the rigs)
    if (cardOn && h > 0.02) {
      if (busy.L <= 0.001) P.handRig.L.set(HOLD_SHAPE, P.hand.L.quaternion);
      if (busy.R <= 0.001) P.handRig.R.set(HOLD_SHAPE, P.hand.R.quaternion);
    }
    if (hands.R) P.handRig.R.set(hands.R, P.hand.R.quaternion);
    if (hands.L) P.handRig.L.set(hands.L, P.hand.L.quaternion);
    // ---- the phone in the right hand (or away in a pocket)
    const ph = this.phone;
    ph.g.visible = torch > 0.02;
    if (ph.g.visible) {
      P.hand.R.updateMatrixWorld(true);
      const gp = P.handRig.R.root.localToWorld(new THREE.Vector3(-0.02, -0.085, 0.035));
      ph.g.position.copy(gp).applyMatrix4(inv);
      // screen toward the holder, the torch out toward the field
      const hq = P.hand.R.getWorldQuaternion(_q);
      const pq = hq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
      ph.g.quaternion.copy(gq).multiply(pq);
      ph.g.scale.setScalar(1 / sc.x);
    }
    const on = clamp01(pose.torchOn ?? 0) * (ph.g.visible ? 1 : 0);
    ph.ledMat.color.copy(new THREE.Color(SD.torch)).multiplyScalar(on * 40);
    if (this.torchLight) this.torchLight.intensity = on * 6;
    // ---- the child on a dad's shoulders (when he holds a card; with his hands free she was placed before his arms)
    if (this.child && pose.cardOn !== false) this.placeChild(t, pose, seed);
  }

  /** the child on a dad's shoulders: seated astride the base of his neck, her card overhead (pure; after his body pose) */
  private placeChild(t: number, pose: SdPose, seed: number) {
    const C = this.child!;
    const P = this.al.parts!;
    const cp = pose.child ?? {};
    this.group.updateMatrixWorld(true);
    // her seat: the base of his neck, behind his head (his head comes up between her knees, in front of her)
    const neck = P.neck.localToWorld(new THREE.Vector3(SHOULDERS.x, SHOULDERS.y, SHOULDERS.z));
    const local = neck.clone().applyMatrix4(new THREE.Matrix4().copy(this.group.matrixWorld).invert());
    // her hips on his shoulders: the kid's seated hip height is 0.5 m × her scale below her origin
    const kk = C.def.stature / 1.78;
    local.y -= 0.5 * kk;
    C.update(t, { pos: local, yaw: pose.yaw ?? 0, scale: 1, sit: 1, card: cp.card ?? 1.5, laugh: cp.laugh ?? 0, look: cp.look, frameT: pose.frameT, seed: seed + 9 });
    const CP = C.al.parts;
    if (CP) {
      for (const s of ['L', 'R'] as const) CP.thigh[s].rotation.z += (s === 'L' ? 1 : -1) * CHILD_SPREAD;
      CP.root.updateMatrixWorld(true);
    }
  }

  /** the card's world matrix (centre; +Z out of the front) */
  cardFrame(out = new THREE.Matrix4()) {
    this.card.mesh.updateWorldMatrix(true, false);
    return out.copy(this.card.mesh.matrixWorld);
  }
  /** the card as an oriented box for kit/contact.ts (its bow included) */
  cardBox(name = 'card') {
    return boxOf(this.card.mesh, { x: CARD.w, y: CARD.h, z: CARD.t + CARD.bow }, name, { x: 0, y: 0, z: CARD.bow / 2 });
  }
  /** the hands' collision spheres as kit/contact.ts Spheres (parts 'L.index.0', 'R.palm', …) */
  spheres() {
    // the hand bones' world matrices are only refreshed at render: bring them up to date for this pose first
    this.group.updateMatrixWorld(true);
    return this.al.spheres().map((s) => ({ c: s.c, r: s.r, part: s.name }));
  }
  anchor(name: 'head' | 'top' | 'chest' | 'handL' | 'handR' | 'feet' | 'card' | 'torch', out = new THREE.Vector3()) {
    if (name === 'card') return this.card.mesh.getWorldPosition(out);
    if (name === 'torch') return this.phone.led.getWorldPosition(out);
    return this.al.anchor(name, out);
  }
}

// ====================================================================== THE CROWD (instanced)
/** one marcher's state, set by the caller each sub-frame */
export interface Marcher {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** walk phase (steps) and how much the legs swing (0 standing … 1 walking) */
  walk: number;
  walkAmt: number;
  /** the card: 0 carried at the hip … 1 held up overhead */
  up: number;
  /** how the overhead card is held: 0 upright, its front to the front … 1 flat over the head like a roof, front to the sky (aerials) */
  sky: number;
  /** 0..1 the card turned over about its horizontal axis (1 = the back shows where the front was) */
  flip: number;
  /** the card's FRONT and BACK colours (linear 0..1) */
  color: [number, number, number];
  back: [number, number, number];
  /** the ground's height under the feet, where the shadows fall (default y: a marcher stepping down a stair is
   *  above it for a moment) */
  ground?: number;
  visible: boolean;
}

const crowdGlsl = () => /* glsl */ `
attribute vec4 aAnim;   // walk phase, walk amount, card up, height scale
attribute float aPart;  // 0 body, 1 left leg, 2 right leg, 3 left upper arm, 4 right upper arm, 5 left forearm, 6 right forearm
vec3 crowdRot(vec3 p, vec3 pivot, float ax){ vec3 q = p - pivot; float c = cos(ax), s = sin(ax); return pivot + vec3(q.x, c*q.y - s*q.z, s*q.y + c*q.z); }
vec3 crowdRotZ(vec3 p, vec3 pivot, float az){ vec3 q = p - pivot; float c = cos(az), s = sin(az); return pivot + vec3(c*q.x - s*q.y, s*q.x + c*q.y, q.z); }
vec3 crowdArm(vec3 p, float sgn, float isFore, bool dir){
  float ph = aAnim.x * 3.14159265, amt = aAnim.y, up = aAnim.z;
  vec3 sh = dir ? vec3(0.0) : vec3(sgn * ${CROWD.shoulderX.toFixed(3)}, ${CROWD.shoulderY.toFixed(3)}, 0.0);
  vec3 el = dir ? vec3(0.0) : vec3(sgn * ${CROWD.shoulderX.toFixed(3)}, ${CROWD.elbowY.toFixed(3)}, 0.0);
  // the forearm bends at the elbow (a little always, more with the card up), then the whole arm swings or rises
  if (isFore > 0.5) p = crowdRot(p, el, -(${CROWD.bend0.toFixed(3)} + up * ${CROWD.bendUp.toFixed(3)}));
  float swing = sin(ph) * 0.3 * amt * sgn * (1.0 - up);
  p = crowdRot(p, sh, swing - up * ${CROWD.raise.toFixed(3)});
  p = crowdRotZ(p, sh, sgn * up * 0.06);
  return p;
}
vec3 crowdPose(vec3 p){
  float ph = aAnim.x * 3.14159265, amt = aAnim.y;
  if (aPart > 0.5 && aPart < 2.5) {
    float sgn = aPart < 1.5 ? 1.0 : -1.0;
    p = crowdRot(p, vec3(0.0, 0.9, 0.0), -sin(ph) * 0.42 * amt * sgn);
  } else if (aPart > 2.5) {
    float sgn = (aPart < 3.5 || (aPart > 4.5 && aPart < 5.5)) ? 1.0 : -1.0;
    p = crowdArm(p, sgn, aPart > 4.5 ? 1.0 : 0.0, false);
  }
  return p;
}
vec3 crowdNormal(vec3 n){
  float ph = aAnim.x * 3.14159265, amt = aAnim.y;
  if (aPart > 0.5 && aPart < 2.5) {
    float sgn = aPart < 1.5 ? 1.0 : -1.0;
    n = crowdRot(n, vec3(0.0), -sin(ph) * 0.42 * amt * sgn);
  } else if (aPart > 2.5) {
    float sgn = (aPart < 3.5 || (aPart > 4.5 && aPart < 5.5)) ? 1.0 : -1.0;
    n = crowdArm(n, sgn, aPart > 4.5 ? 1.0 : 0.0, true);
  }
  return n;
}
`;

/** the crowd figure's joints (m, a 1.75 m figure) and how its arms hold a card up (rad) */
export const CROWD = { shoulderX: 0.2, shoulderY: 1.43, elbowY: 1.15, wristY: 0.9, bend0: 0.12, bendUp: 1.15, raise: 2.55 };

/** where the crowd figure's hand is (figure space) for an arm pose: the same rotations as the vertex shader */
function crowdHand(sgn: number, up: number, swing: number, out: THREE.Vector3) {
  const rotX = (p: THREE.Vector3, pv: THREE.Vector3, a: number) => {
    const qy = p.y - pv.y;
    const qz = p.z - pv.z;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    p.set(p.x, pv.y + c * qy - s2 * qz, pv.z + s2 * qy + c * qz);
  };
  const sh = new THREE.Vector3(sgn * CROWD.shoulderX, CROWD.shoulderY, 0);
  const el = new THREE.Vector3(sgn * CROWD.shoulderX, CROWD.elbowY, 0);
  out.set(sgn * CROWD.shoulderX, CROWD.wristY - 0.05, 0.01);
  rotX(out, el, -(CROWD.bend0 + up * CROWD.bendUp));
  rotX(out, sh, swing - up * CROWD.raise);
  // the small inward roll about z
  const a = sgn * up * 0.06;
  const qx = out.x - sh.x;
  const qy = out.y - sh.y;
  out.set(sh.x + Math.cos(a) * qx - Math.sin(a) * qy, sh.y + Math.sin(a) * qx + Math.cos(a) * qy, out.z);
  return out;
}

function crowdMaterial(env: THREE.Texture | undefined, o: THREE.MeshStandardMaterialParameters) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.04;
  }
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + crowdGlsl())
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = crowdNormal(vec3(normal));\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = crowdPose(vec3(position));');
  };
  m.customProgramCacheKey = () => 'sd-crowd-' + (o.vertexColors ? 'vc' : 'n');
  return m;
}

/** tag every vertex of g with a part id (the vertex shader's aPart) */
function part(g: THREE.BufferGeometry, id: number) {
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(id), 1));
  return g.index ? g.toNonIndexed() : g;
}
function merge(gs: THREE.BufferGeometry[]) {
  const ng = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = ng.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const prt = new Float32Array(total);
  let o = 0;
  for (const g of ng) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    prt.set(g.attributes.aPart.array as Float32Array, o);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('aPart', new THREE.BufferAttribute(prt, 1));
  return out;
}

/** a simple crowd figure 1.75 m tall: clothes (torso, legs, sleeves), skin (head, hands), hair or hat */
function crowdGeometry(far = false) {
  // 'far' (aerials, the far stand): fewer segments; from 100 m a figure is a few pixels
  const sg = (a: number) => (far ? Math.max(5, Math.round(a / 2)) : a);
  const T = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
  const C = CROWD;
  // clothes: a jacket lathed from the hem to the collar (hips, waist, chest, sloping shoulders), flattened front to back
  const prof: [number, number][] = [
    [0.172, 0.84],
    [0.165, 0.92],
    [0.152, 1.04],
    [0.168, 1.2],
    [0.186, 1.33],
    [0.19, 1.4],
    [0.15, 1.46],
    [0.07, 1.5],
    [0.055, 1.52],
  ];
  const torso = new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    sg(18),
  );
  torso.scale(1, 1, 0.64);
  const clothes = [part(torso, 0)];
  for (const [sx, id] of [
    [1, 1],
    [-1, 2],
  ] as const) {
    const leg = new THREE.CylinderGeometry(0.08, 0.055, 0.84, sg(10), 2);
    clothes.push(part(T(leg, sx * 0.088, 0.47, 0), id));
    const shoe = new THREE.CapsuleGeometry(0.045, 0.14, 3, sg(8));
    shoe.rotateX(Math.PI / 2);
    shoe.scale(1.1, 0.75, 1);
    clothes.push(part(T(shoe, sx * 0.09, 0.04, 0.045), id));
  }
  for (const [sx, idU, idF] of [
    [1, 3, 5],
    [-1, 4, 6],
  ] as const) {
    const upper = new THREE.CylinderGeometry(0.056, 0.048, C.shoulderY - C.elbowY + 0.04, sg(8), 1);
    clothes.push(part(T(upper, sx * C.shoulderX, (C.shoulderY + C.elbowY) / 2, 0), idU));
    const fore = new THREE.CylinderGeometry(0.047, 0.04, C.elbowY - C.wristY + 0.03, sg(8), 1);
    clothes.push(part(T(fore, sx * C.shoulderX, (C.elbowY + C.wristY) / 2, 0), idF));
  }
  // skin: head (with a jaw), neck, hands
  const head = new THREE.SphereGeometry(0.1, sg(16), sg(12));
  head.scale(0.86, 1.1, 0.98);
  const skin = [part(T(head, 0, 1.64, 0.012), 0), part(T(new THREE.CylinderGeometry(0.045, 0.05, 0.12, sg(8)), 0, 1.53, 0), 0)];
  for (const [sx, id] of [
    [1, 5],
    [-1, 6],
  ] as const) {
    const hand = new THREE.SphereGeometry(0.045, sg(8), sg(6));
    hand.scale(0.8, 1.2, 0.6);
    skin.push(part(T(hand, sx * C.shoulderX, C.wristY - 0.05, 0.01), id));
  }
  // hair: a cap over the back and top of the head, fuller at the back
  const hair = new THREE.SphereGeometry(0.108, sg(16), sg(10), 0, Math.PI * 2, 0, Math.PI * 0.62);
  hair.scale(0.9, 1.06, 1.04);
  const hairG = [part(T(hair, 0, 1.655, -0.008), 0)];
  return { clothes: merge(clothes), skin: merge(skin), hair: merge(hairG) };
}

/**
 * THE CROWD'S SHADOWS ON THE GROUND (sweep 7 #4: the marchers floated, pasted on the track, the stairs and the
 * field: the ground's shaders take no shadow maps). Under every marcher, two things drawn on the ground they stand
 * on and multiplied into it (they only darken):
 *   - the contact: a soft dark ellipse round the feet (the occlusion where shoes meet the ground; every light);
 *   - a cast shadow from each floodlight pylon (and a far light such as the quarter's moon: the first extra light
 *     whose range is over FAR_RANGE), laid away from it, as long as the body's height over the lamp's height above
 *     the horizon, as dark as that lamp's share of the light at the feet: a stadium player's four faint shadows.
 * The shadows follow the banks (a pylon switched off casts none) and the haze (they fade with the bowl's fog).
 */
export const CROWD_SHADOW = {
  /** the contact: radius across and along the feet (m, before the marcher's own scale) and darkness at its heart */
  blobX: 0.34,
  blobZ: 0.42,
  blob: 0.6,
  /** a cast shadow: the body's width (m) and its darkness at the feet where its lamp is the only light */
  castW: 0.46,
  cast: 0.78,
  /** the body's height it falls from (m) and the longest a shadow gets (m: a low moon's) */
  height: 1.72,
  maxLen: 7,
  /** an extra light counts as far (it casts) when its range is over this (m) */
  farRange: 200,
  /** lift off the ground (m) */
  lift: 0.02,
};
/** pylons 0..3 and the first extra light (index 4) cast; slot 0 is the contact */
const SHADOW_SLOTS = 6;

function crowdShadowGeometry() {
  const pos: number[] = [];
  const q: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s < SHADOW_SLOTS; s++) {
    const base = pos.length / 3;
    // slot 0: x, z in −1..1 round the feet; casts: x across −1..1, z along 0..1 from the heel
    const z0 = s === 0 ? -1 : -0.04;
    for (const [x, z] of [
      [-1, z0],
      [1, z0],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(0, 0, 0);
      q.push(s, x, z);
    }
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3));
  g.setIndex(idx);
  return g;
}

function crowdShadowMaterial() {
  const S = CROWD_SHADOW;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...SDL_U,
      uBlob: { value: new THREE.Vector3(S.blobX, S.blobZ, S.blob) },
      uCast: { value: new THREE.Vector4(S.castW, S.cast, S.height, S.maxLen) },
      uFar: { value: S.farRange },
      uLift: { value: S.lift },
    },
    vertexShader: /* glsl */ `
      ${SDL_GLSL}
      attribute vec3 aQ;
      uniform vec3 uBlob; uniform vec4 uCast; uniform float uFar, uLift;
      varying vec2 vQ; varying float vK; varying float vSlot;
      float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      void main(){
        mat4 M = modelMatrix * instanceMatrix;
        vec3 foot = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float hs = length(M[0].xyz);
        int slot = int(aQ.x + 0.5);
        vSlot = aQ.x; vQ = aQ.yz; vK = 0.0;
        if (hs < 1e-4) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        // the ground's light at the feet: every lamp's irradiance on an upward face, and the ambient
        vec3 here = foot + vec3(0.0, 0.05, 0.0);
        float tot = lum(sdlAmb);
        for (int j = 0; j < SDL_N; j++) {
          if (sdlC[j].x + sdlC[j].y + sdlC[j].z <= 0.0) continue;
          vec3 Lj; vec3 Ej = sdlE(j, here, Lj);
          tot += lum(Ej) * max(Lj.y, 0.0);
        }
        vec3 p;
        if (slot == 0) {
          // the contact, turned with the marcher (its long axis along the feet)
          vec3 ax = normalize(M[0].xyz), az = normalize(M[2].xyz);
          p = foot + (ax * aQ.y * uBlob.x + az * aQ.z * uBlob.y) * hs;
          vK = 1.0;
        } else {
          int i = slot - 1;
          vec3 L = vec3(0.0, 1.0, 0.0);
          float share = 0.0;
          if (sdlC[i].x + sdlC[i].y + sdlC[i].z > 0.0 && (i < SDL_PYL || sdlR[i] > uFar)) {
            vec3 E = sdlE(i, here, L);
            share = lum(E) * max(L.y, 0.0) / max(tot, 1e-6);
          }
          vec2 h = L.xz; float hl = length(h);
          vec2 dir = hl > 1e-4 ? -h / hl : vec2(0.0, 1.0);
          float len = min(uCast.z * hs * hl / max(L.y, 0.02), uCast.w);
          vec2 side = vec2(-dir.y, dir.x);
          // the shadow widens a little with distance from the feet (the lamp head is metres across: a penumbra)
          float w = uCast.x * hs * 0.5 * (1.0 + 0.5 * aQ.z) + 0.04 * len * aQ.z;
          vec2 xz = foot.xz + dir * aQ.z * len + side * aQ.y * w;
          p = vec3(xz.x, foot.y, xz.y);
          vK = share * step(0.002, share);
        }
        p.y += uLift;
        vec4 wp = vec4(p, 1.0);
        vK *= exp(-length(cameraPosition - p) * sdlFogD);
        gl_Position = projectionMatrix * viewMatrix * wp;
        if (vK <= 0.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBlob; uniform vec4 uCast;
      varying vec2 vQ; varying float vK; varying float vSlot;
      void main(){
        float a;
        if (vSlot < 0.5) {
          float r = length(vQ);
          a = uBlob.z * (1.0 - smoothstep(0.15, 1.0, r));
        } else {
          // a body lying along the ground from the heels: legs, the shoulders' width, the head
          float y = clamp(vQ.y, 0.0, 1.0);
          float hw = mix(0.42, 1.0, smoothstep(0.08, 0.55, y));
          hw = mix(hw, 0.42, smoothstep(0.8, 0.88, y));
          float soft = 0.18 + 0.45 * y;
          float across = 1.0 - smoothstep(hw - soft, hw + soft * 0.3, abs(vQ.x));
          float along = smoothstep(-0.04, 0.03, vQ.y) * (1.0 - smoothstep(0.9, 1.0, vQ.y));
          a = uCast.y * across * along * (1.0 - 0.45 * y);
        }
        a = clamp(a * vK, 0.0, 0.95);
        gl_FragColor = vec4(vec3(1.0 - a), 1.0);
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
}

/**
 * Shadows on the ground (CROWD_SHADOW) for n people: SdCrowd has its own; a section adds one for its hero
 * SdPersons (the walk's walkers, the row): `const sh = new SdShadows(8); group.add(sh.mesh);` then each sub-frame
 * `sh.set(i, x, groundY, z, yaw, scale)` or `sh.hide(i)`, and `sh.commit()`.
 */
export class SdShadows {
  readonly mesh: THREE.InstancedMesh;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  constructor(n: number) {
    const sh = new THREE.InstancedMesh(crowdShadowGeometry(), crowdShadowMaterial(), n);
    sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // never frustum-culled: an instanced mesh's bounding sphere is computed once, from its first frame's instances
    sh.frustumCulled = false;
    // first among the see-through things (before the haze and the beams)
    sh.renderOrder = -1;
    sh.name = 'sd-shadows';
    this.mesh = sh;
    for (let i = 0; i < n; i++) this.hide(i);
  }
  /** person i stands with their feet at (x, ground, z), facing yaw, at scale (1 = a 1.72 m body) */
  set(i: number, x: number, ground: number, z: number, yaw = 0, scale = 1) {
    this.q.setFromEuler(this.e.set(0, yaw, 0));
    this.mesh.setMatrixAt(i, this.m4.compose(this.p.set(x, ground, z), this.q, this.s.set(scale, scale, scale)));
  }
  hide(i: number) {
    this.mesh.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
  }
  commit() {
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface SdCrowdOpts {
  n: number;
  seed?: number;
  env?: THREE.Texture;
  /** 'far': a lighter figure for aerials and the far side (default 'near') */
  detail?: 'near' | 'far';
  /** the shadows on the ground under every marcher (CROWD_SHADOW; default true) */
  shadows?: boolean;
}

/** thousands of simple marchers (instanced), each posed by the caller per sub-frame */
export class SdCrowd {
  readonly group = new THREE.Group();
  readonly n: number;
  private meshes: THREE.InstancedMesh[] = [];
  private card: THREE.InstancedMesh;
  private cardBack: THREE.InstancedMesh;
  private shadow: SdShadows | null = null;
  private anim: THREE.InstancedBufferAttribute;
  private seeds: Float32Array;
  private st: Marcher = { x: 0, y: 0, z: 0, yaw: 0, walk: 0, walkAmt: 0, up: 0, sky: 0, flip: 0, color: [0.7, 0.05, 0.05], back: [0.85, 0.83, 0.78], visible: true };
  private qf = new THREE.Quaternion();
  private ax = new THREE.Vector3(1, 0, 0);
  private hl = new THREE.Vector3();
  private hr = new THREE.Vector3();
  private hm = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(o: SdCrowdOpts) {
    this.n = o.n;
    const seed = o.seed ?? 1;
    this.seeds = new Float32Array(o.n);
    for (let i = 0; i < o.n; i++) this.seeds[i] = hash(i * 1.618 + seed * 7.7);
    const G = crowdGeometry(o.detail === 'far');
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(o.n * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    const mats = [crowdMaterial(o.env, { color: 0xffffff, roughness: 0.88 }), crowdMaterial(o.env, { color: 0xffffff, roughness: 0.6 }), crowdMaterial(o.env, { color: 0xffffff, roughness: 0.5 })];
    const geos = [G.clothes, G.skin, G.hair];
    geos.forEach((g, k) => {
      g.setAttribute('aAnim', this.anim);
      const im = new THREE.InstancedMesh(g, mats[k], o.n);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = true;
      im.receiveShadow = true;
      this.meshes.push(im);
      this.group.add(im);
    });
    // per-instance colours: clothes (mixed, muted), skin tones, hair
    // muted tops (a crowd at night); hi-vis is rare (about 1 in 150) or it reads as noise over the cards
    const tops = [0x1f3a5a, 0x8a2a2a, 0x15161a, 0x26304a, 0x35503a, 0xb8b2a4, 0x5a5c64, 0x6e2a2a, 0x34475f, 0x6c5632, 0x3a3a24, 0x2e3036, 0x7a4430, 0x2a5c60, 0x4a5032];
    const hairs = [HAIR.black, HAIR.dark, HAIR.brown, HAIR.auburn, HAIR.fair, HAIR.grey, 0x1e2a3a, 0x8a2a2a, 0xd8d2c4];
    for (let i = 0; i < o.n; i++) {
      const h = (k: number) => hash(i * 3.71 + k * 11.3 + seed);
      this.meshes[0].setColorAt(i, lin(h(4) < 1 / 150 ? 0xc8dc30 : tops[Math.floor(h(1) * tops.length)]));
      this.meshes[1].setColorAt(i, lin(SKIN[Math.floor(h(2) * SKIN.length)]));
      this.meshes[2].setColorAt(i, lin(hairs[Math.floor(h(3) * hairs.length)]));
    }
    // the cards: two faces of bowed matte stock (front +z, back −z), each its own colour, lit like paper
    const face = (back: boolean) => {
      const g = new THREE.PlaneGeometry(CARD.w, CARD.h, 6, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / (CARD.w / 2);
        p.setZ(i, CARD.bow * (1 - u * u) + CARD.t / 2);
      }
      g.computeVertexNormals();
      if (back) g.rotateY(Math.PI);
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
      if (o.env) {
        m.envMap = o.env;
        m.envMapIntensity = 0.04;
      }
      const im = new THREE.InstancedMesh(g, m, o.n);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = true;
      this.group.add(im);
      for (let i = 0; i < o.n; i++) im.setColorAt(i, back ? new THREE.Color(0.85, 0.83, 0.78) : new THREE.Color(0.7, 0.05, 0.05));
      return im;
    };
    this.card = face(false);
    this.cardBack = face(true);
    if (o.shadows !== false) {
      this.shadow = new SdShadows(o.n);
      this.group.add(this.shadow.mesh);
    }
  }

  /** a stable random 0..1 per marcher */
  seedOf(i: number) {
    return this.seeds[i];
  }

  /** pose every marcher: fn(i, m) fills m (it starts from the defaults each call) */
  update(t: number, fn: (i: number, m: Marcher) => void) {
    const A = this.anim.array as Float32Array;
    const m = this.st;
    for (let i = 0; i < this.n; i++) {
      m.x = 0;
      m.y = 0;
      m.z = 0;
      m.yaw = 0;
      m.walk = 0;
      m.walkAmt = 0;
      m.up = 0;
      m.sky = 0;
      m.flip = 0;
      m.color = [0.7, 0.05, 0.05];
      m.back = [0.85, 0.83, 0.78];
      m.visible = true;
      m.ground = undefined;
      fn(i, m);
      const hs = 0.9 + this.seeds[i] * 0.16;
      if (!m.visible) {
        this.m4.makeScale(0, 0, 0);
        for (const im of this.meshes) im.setMatrixAt(i, this.m4);
        this.card.setMatrixAt(i, this.m4);
        this.cardBack.setMatrixAt(i, this.m4);
        this.shadow?.mesh.setMatrixAt(i, this.m4);
        continue;
      }
      this.q.setFromEuler(this.e.set(0, m.yaw, 0));
      this.m4.compose(this.p.set(m.x, m.y, m.z), this.q, this.s.set(hs, hs, hs));
      for (const im of this.meshes) im.setMatrixAt(i, this.m4);
      if (this.shadow) {
        this.m4.elements[13] = m.ground ?? m.y;
        this.shadow.mesh.setMatrixAt(i, this.m4);
      }
      A[i * 4] = m.walk;
      A[i * 4 + 1] = m.walkAmt;
      A[i * 4 + 2] = m.up;
      A[i * 4 + 3] = hs;
      // the card between the hands: at the hip (carried, edge-on at the side) → held up (face out), from the
      // same arm pose as the vertex shader (crowdHand), so the hands are on its side edges
      const up = m.up;
      const swing = Math.sin(m.walk * Math.PI) * 0.3 * m.walkAmt * (1 - up);
      const hl = crowdHand(1, up, swing, this.hl);
      const hr = crowdHand(-1, up, -swing, this.hr);
      const mid = this.hm.copy(hl).add(hr).multiplyScalar(0.5);
      const cy = (mid.y + 0.1 * up) * hs;
      const cz = (mid.z + 0.03) * hs;
      const cx = (1 - up) * 0.24 * hs;
      const lx = cx * Math.cos(m.yaw) + cz * Math.sin(m.yaw);
      const lz = -cx * Math.sin(m.yaw) + cz * Math.cos(m.yaw);
      const tw = (this.seeds[i] - 0.5) * 0.14;
      this.q.setFromEuler(this.e.set(-0.12 * up + (1 - up) * 0.1 - m.sky * up * 1.45, m.yaw + (1 - up) * (Math.PI / 2) + tw, tw * 0.6, 'YXZ'));
      if (m.flip > 0) this.q.multiply(this.qf.setFromAxisAngle(this.ax, m.flip * Math.PI));
      // cards laid flat to the sky are seen only from far overhead: they spread to close the gaps between the marchers,
      // so the picture they make reads whole (sweep 8: their heads and jackets speckled the Earth and its night)
      const flat = hs * (1 + CROWD_SKY_SPREAD * m.sky);
      this.m4.compose(this.p.set(m.x + lx, m.y + cy, m.z + lz), this.q, this.s.set(flat, flat, flat));
      this.card.setMatrixAt(i, this.m4);
      this.cardBack.setMatrixAt(i, this.m4);
      this.card.setColorAt(i, this.c.setRGB(m.color[0], m.color[1], m.color[2]));
      this.cardBack.setColorAt(i, this.c.setRGB(m.back[0], m.back[1], m.back[2]));
    }
    for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
    if (this.shadow) this.shadow.mesh.instanceMatrix.needsUpdate = true;
    for (const im of [this.card, this.cardBack]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    this.anim.needsUpdate = true;
  }
}

// ====================================================================== layouts
/**
 * The athletics track, as A's seat map has it (heroes/sd-stadium-map.ts TRACK; mirrored here until it's committed):
 * a 400 m, 8-lane track round the field at y = 0, the straights along z at x = ±(rIn + …), the bends half circles
 * round (0, ±halfStraight); north (the scoreboard) is −z, east +x.
 */
export const TRACK = { halfStraight: 42.195, rIn: 36.5, lanes: 8, lane: 1.22, y: 0 };
/** how much a card laid flat to the sky spreads (× its size, at m.sky 1) */
const CROWD_SKY_SPREAD = 1.0;

/**
 * A point on the track at distance s (m) along lane `lane` (0 = the inside lane; fractions move across the lanes),
 * running the athletes' way (anticlockwise seen from above: north up the east straight). s = 0 is the south end of
 * the east straight. out.yaw (an extra field) is the heading as an Object3D rotation.y (local +z forward).
 */
export function trackPoint(s: number, lane: number, track = TRACK, out = new THREE.Vector3() as THREE.Vector3 & { yaw?: number }) {
  const r = track.rIn + (lane + 0.5) * track.lane;
  const L = 2 * track.halfStraight;
  const hs = track.halfStraight;
  const per = 2 * L + 2 * Math.PI * r;
  let u = ((s % per) + per) % per;
  let x: number;
  let z: number;
  let yaw: number;
  if (u < L) {
    // the east straight, south → north (−z)
    x = r;
    z = hs - u;
    yaw = Math.PI;
  } else if ((u -= L) < Math.PI * r) {
    // the north bend, east → west round (0, −hs)
    const a = u / r;
    x = Math.cos(a) * r;
    z = -hs - Math.sin(a) * r;
    yaw = Math.PI + a;
  } else if ((u -= Math.PI * r) < L) {
    // the west straight, north → south
    x = -r;
    z = -hs + u;
    yaw = 0;
  } else {
    // the south bend, west → east round (0, +hs)
    u -= L;
    const a = u / r;
    x = -Math.cos(a) * r;
    z = hs + Math.sin(a) * r;
    yaw = a;
  }
  out.set(x, track.y, z);
  out.yaw = yaw;
  return out;
}
/** the track's lap length in lane `lane` */
export const trackLap = (lane: number, track = TRACK) => 4 * track.halfStraight + 2 * Math.PI * (track.rIn + (lane + 0.5) * track.lane);

/** n loose positions filling a rectangle (x0..x1, z0..z1): a jittered grid, never ranks */
export function crowdField(n: number, rect: { x0: number; x1: number; z0: number; z1: number }, seed = 1) {
  const W = rect.x1 - rect.x0;
  const D = rect.z1 - rect.z0;
  const cols = Math.max(1, Math.round(Math.sqrt((n * W) / D)));
  const rows = Math.ceil(n / cols);
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const jx = (hash(i * 2.13 + seed) - 0.5) * 0.8;
    const jz = (hash(i * 3.71 + seed * 2) - 0.5) * 0.8;
    out.push({ x: rect.x0 + ((c + 0.5 + jx) / cols) * W, z: rect.z0 + ((r + 0.5 + jz) / rows) * D });
  }
  return out;
}

// ====================================================================== PHONE TORCHES (instanced)
/** one torch's state, set by the caller each sub-frame */
export interface Torch {
  x: number;
  y: number;
  z: number;
  /** the way the torch points (Object3D rotation.y: local +z out of the LED) and its tilt up (rad) */
  yaw: number;
  pitch: number;
  /** 0..1 the LED */
  on: number;
  visible: boolean;
}

/**
 * Phones held up in a crowd, each with its torch: a dark slab and a hot white LED that blooms (the only glow a
 * person carries). For the quarter's "torches come on one by one" across a stand. The caller places them (a fan's
 * raised hand: seatFrame(i).cardStanding + up) and passes the nearest few to B's cards as `lights.torches`.
 *   const torches = new SdTorches(400);  ctx.group.add(torches.group);
 *   torches.update((i, m) => { m.x = …; m.y = …; m.z = …; m.yaw = …; m.on = 0..1; });
 */
export class SdTorches {
  readonly group = new THREE.Group();
  readonly n: number;
  private body: THREE.InstancedMesh;
  private led: THREE.InstancedMesh;
  private st: Torch = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: 0, visible: true };
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();
  constructor(n: number, env?: THREE.Texture) {
    this.n = n;
    const bm = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.3 });
    if (env) {
      bm.envMap = env;
      bm.envMapIntensity = 0.2;
    }
    this.body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.072, 0.15, 0.008), bm, n);
    const lg = new THREE.CircleGeometry(0.006, 10);
    lg.translate(0.022, 0.06, 0.0045);
    this.led = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    for (const im of [this.body, this.led]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      this.group.add(im);
    }
    for (let i = 0; i < n; i++) this.led.setColorAt(i, new THREE.Color(0, 0, 0));
  }
  update(fn: (i: number, m: Torch) => void) {
    const m = this.st;
    const torch = new THREE.Color(SD.torch);
    for (let i = 0; i < this.n; i++) {
      m.x = m.y = m.z = 0;
      m.yaw = 0;
      m.pitch = 0;
      m.on = 0;
      m.visible = true;
      fn(i, m);
      if (!m.visible) {
        this.m4.makeScale(0, 0, 0);
        this.body.setMatrixAt(i, this.m4);
        this.led.setMatrixAt(i, this.m4);
        continue;
      }
      this.q.setFromEuler(this.e.set(-m.pitch, m.yaw, 0, 'YXZ'));
      this.m4.compose(this.p.set(m.x, m.y, m.z), this.q, this.s);
      this.body.setMatrixAt(i, this.m4);
      this.led.setMatrixAt(i, this.m4);
      this.led.setColorAt(i, this.c.copy(torch).multiplyScalar(m.on * 60));
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.led.instanceMatrix.needsUpdate = true;
    if (this.led.instanceColor) this.led.instanceColor.needsUpdate = true;
  }
}
