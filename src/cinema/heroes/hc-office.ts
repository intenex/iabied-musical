import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema, SubFrame } from '../cinema.ts';
import { tryModel, eachMaterial, type ModelInstance } from '../kit/models.ts';
import { text3d, type Text3D } from '../kit/text3d.ts';
import { clamp01, lerp, smooth, hash } from '../kit/anim.ts';
import { HC } from './hc-palette.ts';

/** the office's own words (No. 08 is the one film that still uses its props) */
const WORDS = { slate: 'No. 07 · HOPES & COPES', door: 'THE MACHINE', tubePlate: 'PNEUMATIC DESPATCH' };
import { artReady, canvas, texture, laidPaper, noiseAt, hash2, inkText, font, paperTone } from './hc-art.ts';

/**
 * THE OFFICE OF HOPES & COPES (No. 07 "Hopes and Copes"): a lamplit
 * Victorian correspondence office at night. Owner: builder A. Used by every
 * section (B–E build on it). Stable API below; it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   Metres. Origin = the centre of the desk top SURFACE (y = 0 is the desk
 *   top; the floor is OFFICE.floorY). +y up. The camera normally sits at +z
 *   looking toward -z: the back wall (OFFICE.wallZ) with the MACHINE door
 *   centred on it (OFFICE.door). The desk is OFFICE.deskW × OFFICE.deskD.
 *   Suggested places for things live in OFFICE.slots (Vector3 on the desk
 *   top; copy them, don't mutate): lamp, blotter, card (where a proposition
 *   card lies to be read), inkwell, tray, tube (the terminal's foot),
 *   stampRack, theatre (a 50 cm toy theatre fits here), tally, globe, orrery,
 *   glue. Props you don't want in a shot: set({ show: { tray: false } }). On the wall right
 *   of the door hangs a pigeonhole cabinet stuffed with letters (prop 'pigeonholes').
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   const office = await HcOffice.create(ctx.cin, opts?)   // in setup(); loads desk + lamp models
 *   ctx.group.add(office.group)
 *     opts = { props?: { [PropKey]: boolean } (which props to build; default all),
 *              dust?: number (motes, default 700), shadowSize?: number (default 2048) }
 *
 * ── Every sub-frame (pure function of time) ──────────────────────────────
 *   office.set(state: OfficeState, sub)       pass the SubFrame: lights jitter across the
 *                                             sub-frames for soft shadows
 *   OfficeState (all optional; defaults = the lamplit office, door breathing):
 *     t           time (s): breathing, dust, flicker            (default sub.t)
 *     lamp        0 off .. 1 on (the banker's lamp, the KEY)    (1)
 *     lampWarm    0 .. 1: the lamp dims toward red-orange       (0)
 *     lampRock    radians: the lamp rocks on its base (jolts)   (0)
 *     chain       0..1 the lamp's pull chain tugged down (the click)  (0)
 *     fill        warm room bounce multiplier                   (1)
 *     door        the machine's blue glow behind the glass      (1)
 *     doorBreath  breathing amplitude 0..1                      (1)
 *     doorAjar    0 shut .. 1 open a crack (the coda)           (0)
 *     doorOpen    0 shut .. 1 swung wide open (~100°, same hinge; the chorus cabinet)  (0)
 *     doorIn      doorOpen swings the leaf into the office, toward us (to LEAF_IN), not away (false)
 *     behindGlow  multiplier for the flat blue backdrop behind the door (drop it to
 *                 ~0.15 when you stand something lit in office.behind)  (1)
 *     heat        0..1 the interlude: heat-orange tint, haze    (0)
 *     dust        0..1 motes in the lamp beam                   (1)
 *     limelight   0..1 the music-hall spot that throws HER shadow on the wall (0)
 *     dame        DameState: the debunker's shadow (needs limelight > 0 to show); she faces the door (+x)
 *     flap        0 shut .. 1 open: the tube's mouth flap (use tubeFlap())
 *     jolt        0..1 a desk jolt (from a stamp impact): props hop
 *     show        { [PropKey]: boolean } hide props per shot
 *   DameState = { x (wall x of her centre), y (her feet, world y; default the
 *     floor), size (her height to the crown in m, default 1.75; the plumes add ~0.5), pose: DamePose | 'idle' |
 *     'mc' | 'still' | 'point', time (s, for the feathers' sway) }
 *   DamePose  = { arm (0 at her side .. 1 flung up and out, MC style), fan (0..1 her other hand's
 *     fan opens), lean (-1..1), nod (-1..1), plume (0..1 feather sway) }
 *   damePose(a, b, k) blends two poses; DAME_POSES has the presets.
 *
 * ── Helpers ──────────────────────────────────────────────────────────────
 *   office.tubeMouth()  → { pos, dir }      world point and direction letters leave the tube
 *   tubeFlap(t, shots[]) → 0..1             flap angle from a list of shoot times (the thunk)
 *   tubeThunk(t, shots[]) → 0..1            an impulse at each shot (for shake / dust puffs)
 *   office.lampPos()    → Vector3           the bulb (world), for focus pulls or flares
 *   office.doorCentre() → Vector3           the middle of the glass (world): rack-focus target
 *   office.behind       Group               the machine's side of the door (coda: put things
 *                                           here; it's lit blue and only seen through the gap)
 *   OFFICE_GRADE        a base grade for the warm room (spread into cin.grade per shot)
 *   gradeOffice(cin, o?) applies OFFICE_GRADE plus overrides
 *   restyle(root, cin, o?) restyle a downloaded model into the office light
 *                          (envMap, roughness, shadows): use it on your models
 *   drawSlate(cin, a)   the film's top-left slate (WORDS.slate), same on every section
 *
 * ── Light ────────────────────────────────────────────────────────────────
 *   The office is lit by real three.js lights, so any MeshStandardMaterial you
 *   add is lit the same way (give it envMap = cin.envMap and a low
 *   envMapIntensity, ~0.05–0.2, or it gets a flat milky fill):
 *     KEY   the lamp: a warm SpotLight from the bulb, soft shadows (desk props cast)
 *     FILL  a dim warm hemisphere bounce
 *     RIM   the door: a blue RectAreaLight from the glass (spill on the floor and desk edge)
 *     LIME  the limelight (front-left, high): only HER cut-out casts its shadow
 *   Casting shadows: set mesh.castShadow / receiveShadow on your meshes (restyle() does).
 *   office.lights exposes them if a shot needs to push one.
 */

export type PropKey = 'desk' | 'lamp' | 'blotter' | 'inkwell' | 'tray' | 'tube' | 'rack' | 'room' | 'door' | 'dust' | 'pigeonholes';

export const OFFICE = {
  deskW: 1.61,
  deskD: 0.66,
  deskH: 0.82,
  floorY: -0.82,
  ceilY: 2.2,
  wallZ: -1.9,
  wallX: 2.6,
  /** the door on the back wall: leaf centre x, width, height; the glass panel (world y range) */
  door: { x: 0.42, w: 0.86, h: 2.06, glassY0: 0.22, glassY1: 1.12, glassW: 0.62 },
  /** builder B's toy theatre (hc-theatre.ts): put th.root here at this scale (0.8 → a 0.45 m opening) */
  theatre: { pos: new THREE.Vector3(-0.32, 0, -0.04), scale: 0.8 },
  slots: {
    lamp: new THREE.Vector3(0.08, 0, -0.2),
    blotter: new THREE.Vector3(0.38, 0, 0.12),
    card: new THREE.Vector3(0.38, 0.0048, 0.12),
    inkwell: new THREE.Vector3(0.2, 0, -0.19),
    tray: new THREE.Vector3(0.44, 0, -0.18),
    tube: new THREE.Vector3(0.7, 0, -0.22),
    stampRack: new THREE.Vector3(0.71, 0, 0.04),
    theatre: new THREE.Vector3(-0.32, 0, -0.04),
    tally: new THREE.Vector3(0.66, 0, 0.24),
    globe: new THREE.Vector3(-0.5, 0, 0.18),
    orrery: new THREE.Vector3(-0.5, 0, 0.18),
    glue: new THREE.Vector3(-0.05, 0, 0.2),
  },
};

export interface DamePose {
  arm: number;
  fan: number;
  lean: number;
  nod: number;
  plume: number;
  /** the hinged jaw, 0 shut .. 1 open (DAME_JAW_MAX); driven by songs/hopes/sections/speech.ts */
  jaw?: number;
  /** the plumes' follow-through (rad, added; + sweeps them back): the caller springs it after the head */
  plumeLag?: number;
  /** the forearm's own bend (rad, added at the elbow) and the gloved hand's turn (rad, added) */
  elbow?: number;
  wrist?: number;
}
/** the dame's jaw at its widest (rad) */
export const DAME_JAW_MAX = 0.3;
/** the jaw's hinge, just behind and above the mouth's corner, and the corner itself (head-local dame units) */
const DAME_HINGE: [number, number] = [0.025, 0.07];
const DAME_MOUTH: [number, number] = [0.038, 0.0615];
export const DAME_POSES: Record<'idle' | 'mc' | 'still' | 'point', DamePose> = {
  idle: { arm: 0.15, fan: 0.6, lean: 0, nod: 0, plume: 0.6 },
  mc: { arm: 1, fan: 1, lean: -0.35, nod: 0.2, plume: 1 },
  still: { arm: 0, fan: 0, lean: 0, nod: -0.15, plume: 0 },
  point: { arm: 0.62, fan: 0.3, lean: 0.2, nod: 0.1, plume: 0.5 },
};
export function damePose(a: DamePose, b: DamePose, k: number): DamePose {
  const u = clamp01(k);
  const o = (x?: number) => x ?? 0;
  return {
    arm: lerp(a.arm, b.arm, u),
    fan: lerp(a.fan, b.fan, u),
    lean: lerp(a.lean, b.lean, u),
    nod: lerp(a.nod, b.nod, u),
    plume: lerp(a.plume, b.plume, u),
    jaw: lerp(o(a.jaw), o(b.jaw), u),
    plumeLag: lerp(o(a.plumeLag), o(b.plumeLag), u),
    elbow: lerp(o(a.elbow), o(b.elbow), u),
    wrist: lerp(o(a.wrist), o(b.wrist), u),
  };
}
export interface DameState {
  x?: number;
  y?: number;
  size?: number;
  pose?: DamePose | keyof typeof DAME_POSES;
  time?: number;
}

export interface OfficeState {
  t?: number;
  lamp?: number;
  lampWarm?: number;
  lampRock?: number;
  chain?: number;
  fill?: number;
  door?: number;
  doorBreath?: number;
  doorAjar?: number;
  doorOpen?: number;
  doorIn?: boolean;
  behindGlow?: number;
  heat?: number;
  dust?: number;
  limelight?: number;
  dame?: DameState;
  flap?: number;
  jolt?: number;
  show?: Partial<Record<PropKey, boolean>>;
}

export interface OfficeOpts {
  props?: Partial<Record<PropKey, boolean>>;
  dust?: number;
  shadowSize?: number;
}

/** where the lamp points (the left half of the blotter: the card and the theatre's apron both catch it) */
const LAMP_AIM = new THREE.Vector3(0.36, 0, 0.12);
/** the lamp's yaw on the desk (its shade faces the blotter) */
const LAMP_YAW = 0.2;
/** the pigeonhole cabinet on the wall right of the door (centre x, y; cells; depth) */
const PIGEON = { x: 1.55, y: 0.66, cols: 5, rows: 5, cell: [0.16, 0.13] as [number, number], depth: 0.26 };
/** the warm bounce off the lamp's pool (lights the room faintly) */
const BOUNCE_POWER = 0.5;
/** how far the pull chain drops on the click (m) */
const CHAIN_DROP = 0.012;
/** Look (sweep 10) · grounding and the film curve, for every shot of the film (the shared look: recipes in
 *  docs/film-look.md). `ao` darkens creases and the places where things meet (0 = off) and `aoTint`
 *  keeps that dark warm, as paper and wood have it; `contact` is the thin shadow a sheet lays on the blotter on the
 *  side away from the lamp; `film` mixes in the filmic tone curve (0 = the old curve; 0.6 keeps lit paper off the
 *  clip). A section can override any of them for a shot: `gradeOffice(cin, { ao: 0 })` */
export const OFFICE_LOOK = { ao: 0.6, contact: 0.6, film: 0.6, aoTint: [0.3, 0.2, 0.14] as [number, number, number] };
/** the key light's power (the lamp bulb) */
const KEY_POWER = 1.9;
/** Look (sweep 10) · the lamp's pool on the desk: the cone's half angle (rad; smaller = a tighter pool) and how much of
 *  it is soft falloff (1 = the light eases from the pool's centre all the way to its edge, no visible rim) */
const KEY_POOL = { angle: 0.74, soft: 1.0 };
/** Look (sweep 10) · the room's fill under the lamp: `dark` with the lamp off, plus `lamp` with it on (it was 0.25 and
 *  0.55: a fill that strong flattened the pool), and its tones (sky, ground): a cool dusk from the window against the
 *  warm lamp, so the shadows on the desk read blue-grey, not brown */
const FILL = { dark: 0.2, lamp: 0.2, sky: 0x4a4a52, ground: 0x0f0c0a };
/** Look (sweep 10) · the cool rim: a low, shadowless light from behind the desk on the door's side (the machine's
 *  blue glass is its motive). It rakes the desk toward the lens, so leather, brass, wax and paper edges take a cool
 *  sheen against the warm pool. `power` 0 switches it off; `from` is where it comes from, relative to the lamp's aim
 *  (m: x toward the door, y up, z back); `dark` is how much of it stays with the lamp off */
const RIM = { color: 0x9fb4d8, power: 0.3, from: [0.7, 0.66, -1.5] as [number, number, number], dark: 0.35 };
/** Look (sweep 10) · the lamp breathes: a slow, small swell of the key (`amount` of its power; `rate` in rad/s). It
 *  depends only on the frame's time. 0 switches it off */
const KEY_BREATH = { amount: 0.02, rate: 0.9 };
/** Look (sweep 10, round 2) · the blotter is leather, not flat green: a pebbled grain in relief with creases between
 *  the pebbles, tops worn smoother than the creases, the middle polished where hands rest, and the tooled gold border
 *  pressed into it as worn gilt that catches the lamp. `?blotter=0` on the URL (or `on: false`) gives the flat blotter
 *  back, bit for bit.
 *    px      the texture's width (the blotter is 0.52 m wide: 2048 px is about 4 px a millimetre)
 *    pebble  one grain cell in px (6 = about 1.5 mm, a touch over life so it reads in the wide shots)
 *    relief  the depth of the grain in the light (the normal map's scale; 0 = smooth)
 *    crease  how deep the few long wrinkles run against the grain (0 = none)
 *    rough   roughness on the pebble tops and in the creases (lower = more sheen)
 *    wear    how much smoother the middle is than the edges (hands and paper polish it)
 *    shade   how much darker the creases are than the tops in the leather's colour
 *    gold    the tooling: `metal` and `rough` of the gilt, `worn` the share of it rubbed off, `press` how deep the
 *            lines sit, `color` the gilt, `bare` the pressed leather where the gilt is gone
 *    corner  how far the dark corner pieces stand above the green (they are a second layer of leather) */
const BLOTTER = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('blotter') !== '0',
  px: 2048,
  pebble: 6,
  relief: 0.85,
  crease: 0.22,
  rough: [0.5, 0.82] as [number, number],
  wear: 0.1,
  shade: 0.17,
  gold: { metal: 0.6, rough: 0.36, worn: 0.18, press: 1.4, color: '#D8AE5C', bare: '#1A2F22' },
  corner: 1.0,
};
/** the tube's mouth flap (sweep 7, critic-i #2: it was a flat disc in the house brass, whose coarse noise map showed
 *  square cells in v1 E's held insert): a spun brass lid, lathe-turned (fine concentric turning marks, `rings` across
 *  its face, an anisotropic sheen across them), with a rolled bead round its rim (`bead`, m) and a hinge knuckle on a
 *  lug at the top of the mouth (`knuckle`: radius, length, m) */
/** the tube's maker's plate sits this far round the chamber from the spout (radians) */
const PLATE_ROUND = 1.2;
/** the tube's spout tilts down toward the blotter by this (radians) */
const SPOUT_TILT = 0.18;
/** the letter tray (m, outside; walls `wall` thick): sweep 7 (defect 37) widened from 0.24 (a 224 mm inside, under a
 *  235 mm envelope) to fit the intro's four letters with room, its slot moved left so the right wall stays clear of the
 *  tube's foot as before; the walls 28 mm (were 45), so a letter springing open out of the tube clears its front wall,
 *  which stands under the tube's line of fire (the stack inside is 14 mm) */
const TRAY = { w: 0.285, d: 0.3, h: 0.028, wall: 0.008 };
/** the tray's turn on the desk (radians about y) */
const TRAY_YAW = -0.12;

/** the tray's footprint on the desk (outside, m): its centre, turn, half width (x) and half depth (z), wall height.
 *  For things laid on the desk that must keep out of it (chorus A's avalanche heap) */
export function trayFootprint() {
  return { pos: OFFICE.slots.tray.clone(), yaw: TRAY_YAW, hw: TRAY.w / 2, hd: TRAY.d / 2, h: TRAY.h };
}
const FLAP = { r: 0.044, thick: 0.0035, bead: 0.0028, rings: 150, rough: [0.22, 0.4] as [number, number], aniso: 0.55, knuckle: [0.0045, 0.03] as [number, number] };
/** the lamp's green glass: a tint over the model's texture, and how much the bulb glows through it */
const SHADE_TINT = 0x3f9a62;
const SHADE_GLOW = 0.35;
/** the gold lettering sits this far below the top of the glass */
const DOOR_LETTER_DROP = 0.42;
/** the door leaf's swing (radians) at doorAjar = 1 and doorOpen = 1; exported so light casters can follow it (coda-light.ts) */
export const LEAF_AJAR = 0.42;
export const LEAF_OPEN = 1.75;
/** doorIn: the leaf's swing into the office (rad; ~86°, so it stops short of the casing on its hinge side). Sweep 7: the
 *  chorus's cabinet stands 0.4 m behind the doorway, inside the 0.86 m leaf's sweep, so swinging away the leaf went
 *  through the cabinet's left compartments (90.37-90.67); a door swung into the room clears it */
export const LEAF_IN = 1.5;
/** the leaf's thickness (stiles and rails, m) */
const LEAF_T = 0.045;
/** doorIn hangs the leaf on its room-face corner, half its thickness toward us from its centre plane, as a real inswing
 *  door turns on hinges at its room face: its room face then meets the left architrave's inner face at the hinge and
 *  opens away from it. Sweep 7: turned on its centre plane, the swung-in hinge stile stood ~22 mm inside the left
 *  architrave over its first ~54 mm (chorus D, the final) */
export const LEAF_IN_PIVOT = LEAF_T / 2;
/** where the leaf's centre-plane hinge line (the doorLeaf group's origin) moves at swing `sw` (rad, doorLeaf.rotation.y)
 *  when it turns about LEAF_IN_PIVOT: plan offsets from its shut place (final.ts's clearLeaf follows the leaf with it) */
export function leafInShift(sw: number) {
  return { x: -LEAF_IN_PIVOT * Math.sin(sw), z: LEAF_IN_PIVOT * (1 - Math.cos(sw)) };
}
/** the limelight: where it hangs (front-left, high, behind the camera) and its cone (narrow: it lights the wall, not the desk) */
const LIME_POS = new THREE.Vector3(-1.9, 2.2, 3.4);
const LIME_ANGLE = 0.24;
/** the limelight's power at full (candela-ish; the wall is ~5 m away) */
const LIME_POWER = 420;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

let areaInit = false;
function initArea() {
  if (areaInit) return;
  RectAreaLightUniformsLib.init();
  areaInit = true;
}

/** a MeshStandardMaterial in the office light (env controlled, see docs/07-cinema.md) */
export function officeMat(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}): THREE.MeshStandardMaterial {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.08;
  return m;
}

/** spun brass for the tube's flap (FLAP): a lathe's UV v runs along its profile, so the turning marks are drawn as
 *  rows of a thin canvas and come out as concentric rings; the sheen is anisotropic across them */
function spunBrassMat(cin: Cinema): THREE.MeshPhysicalMaterial {
  const H = 1024;
  const [mc, m] = canvas(4, H);
  const [rc, r] = canvas(4, H);
  for (let y = 0; y < H; y++) {
    // fine turning marks: a sharp groove every ring, uneven depth, and a few broader tool passes
    const ring = (y / H) * FLAP.rings;
    const groove = Math.pow(Math.abs(Math.sin(ring * Math.PI)), 6);
    const tool = 0.5 + 0.5 * Math.sin((y / H) * Math.PI * 2 * 7 + 1.3 * hash(Math.floor(ring) * 0.37));
    const n = hash(y * 1.71 + 3) * 0.5 + hash(Math.floor(ring) * 2.3) * 0.5;
    const k = 0.9 + 0.06 * groove + 0.04 * n - 0.03 * tool;
    m.fillStyle = `rgb(${Math.round(255 * k)},${Math.round(232 * k)},${Math.round(196 * k)})`;
    m.fillRect(0, y, 4, 1);
    const rv = FLAP.rough[0] + (FLAP.rough[1] - FLAP.rough[0]) * (0.55 * (1 - groove) + 0.25 * n + 0.2 * tool);
    const g = Math.round(255 * rv);
    r.fillStyle = `rgb(${g},${g},${g})`;
    r.fillRect(0, y, 4, 1);
  }
  const map = texture(mc, true, true);
  const rough = texture(rc, false, true);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xb48c4c, map, roughnessMap: rough, roughness: 1, metalness: 1, anisotropy: FLAP.aniso, anisotropyRotation: Math.PI / 2, side: THREE.DoubleSide });
  mat.envMap = cin.envMap;
  mat.envMapIntensity = 0.3;
  return mat;
}

/** the tube's flap as a lathe profile (r, y), resampled evenly along its length so the turning rings sit evenly:
 *  the back face, the rolled bead round the rim, and the face with a shallow dome inside the bead */
function flapProfile(): THREE.Vector2[] {
  const { r: R, thick: T, bead: B } = FLAP;
  const raw: [number, number][] = [
    [0, -T / 2],
    [R - B * 1.2, -T / 2],
  ];
  // the bead: a roll round the rim, from the back face over the edge to the front
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI;
    raw.push([R - B / 2 + (B / 2) * Math.cos(a), (B / 2) * Math.sin(a) + 0.0003]);
  }
  raw.push([R - B * 1.25, T / 2 - 0.0004], [R * 0.6, T / 2 - 0.0001], [0, T / 2 + 0.0005]);
  const pts = raw.map(([x, y]) => new THREE.Vector2(x, y));
  const len: number[] = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = len[len.length - 1];
  const out: THREE.Vector2[] = [];
  const N = 96;
  for (let k = 0, j = 1; k <= N; k++) {
    const d = (k / N) * total;
    while (j < pts.length - 1 && len[j] < d) j++;
    const u = (d - len[j - 1]) / Math.max(1e-9, len[j] - len[j - 1]);
    out.push(pts[j - 1].clone().lerp(pts[j], Math.min(1, Math.max(0, u))));
  }
  return out;
}

let brassTex: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
/** aged brass: the house brass for the tube, tally, inkwell cap, door knob (env kept low, so it never reads as a glowing streak) */
export function brassMat(cin: Cinema, o: { rough?: number; env?: number; tint?: THREE.ColorRepresentation } = {}): THREE.MeshStandardMaterial {
  if (!brassTex) {
    const S = 256;
    const [mc, m] = canvas(S, S);
    const [rc, r] = canvas(S, S);
    const mi = m.createImageData(S, S);
    const ri = r.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = noiseAt(x, y, 40, 21) * 0.6 + noiseAt(x, y, 7, 22) * 0.4;
        const brush = noiseAt(x * 0.1, y * 6, 3, 23);
        const i = (y * S + x) * 4;
        const k = 0.78 + n * 0.3;
        mi.data[i] = 255 * k;
        mi.data[i + 1] = 235 * k;
        mi.data[i + 2] = 200 * k;
        mi.data[i + 3] = 255;
        const rv = 0.75 + 0.35 * n + 0.15 * brush;
        ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = Math.min(255, rv * 200);
        ri.data[i + 3] = 255;
      }
    m.putImageData(mi, 0, 0);
    r.putImageData(ri, 0, 0);
    brassTex = { map: texture(mc, true, true), rough: texture(rc, false, true) };
  }
  return officeMat(cin, { color: o.tint ?? 0xb48c4c, map: brassTex.map, roughnessMap: brassTex.rough, metalness: 1, roughness: o.rough ?? 0.42, env: o.env ?? 0.22 });
}

/** restyle a downloaded model into the office light: env control, roughness floor, shadows */
export function restyle(root: THREE.Object3D, cin: Cinema, o: { env?: number; rough?: number; cast?: boolean; receive?: boolean; clone?: boolean } = {}) {
  eachMaterial(root, (m) => {
    const mm = (o.clone ? m.clone() : m) as THREE.MeshStandardMaterial;
    if ('envMap' in mm) {
      mm.envMap = cin.envMap;
      mm.envMapIntensity = o.env ?? 0.12;
    }
    if (o.rough !== undefined && 'roughness' in mm) mm.roughness = Math.max(mm.roughness ?? 0, o.rough);
    mm.needsUpdate = true;
    return mm;
  });
  root.traverse((ob) => {
    const me = ob as THREE.Mesh;
    if (!me.isMesh) return;
    me.castShadow = o.cast ?? true;
    me.receiveShadow = o.receive ?? true;
  });
}

let shadowsOn = false;
function enableShadows(r: THREE.WebGLRenderer) {
  if (shadowsOn && r.shadowMap.enabled) return;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  shadowsOn = true;
}

/** the base grade for the lamplit office (warm, a little bloom on brass, film grain) */
export const OFFICE_GRADE = {
  exposure: 1.0,
  bloom: 0.32,
  bloomRadius: 0.75,
  halation: 0.3,
  vignette: 0.42,
  aberration: 0.45,
  grain: 0.07,
  saturation: 1.0,
  contrast: 1.06,
  lift: [0.006, 0.005, 0.008] as [number, number, number],
};
export function gradeOffice(cin: Cinema, o: Partial<typeof OFFICE_GRADE> & Partial<typeof OFFICE_LOOK> & Record<string, unknown> = {}) {
  Object.assign(cin.grade, OFFICE_GRADE, OFFICE_LOOK, o);
}

/** the film's slate, top-left (64 px from the edges), the same in every section */
export function drawSlate(cin: Cinema, a = 1) {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a * 0.75;
  c.fillStyle = '#ECE6D8';
  c.font = '500 15px "Martian Mono"';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '1.5px';
  c.fillText(WORDS.slate.toUpperCase(), 64, 72);
  c.restore();
}

/** flap angle 0..1 for a list of tube shoot times: snaps open as a letter leaves, bounces shut */
export function tubeFlap(t: number, shots: number[]) {
  let f = 0;
  for (const s of shots) {
    const a = t - s;
    if (a < -0.04 || a > 0.9) continue;
    if (a < 0) f = Math.max(f, smooth((a + 0.04) / 0.04) * 0.4);
    else f = Math.max(f, Math.exp(-a / 0.22) * Math.abs(Math.cos(a * 18)) * 1.0 + (a < 0.05 ? 1 : 0) * 0);
  }
  return clamp01(f);
}
/** an impulse at each shoot time (the thunk) */
export function tubeThunk(t: number, shots: number[]) {
  let k = 0;
  for (const s of shots) if (t >= s) k = Math.max(k, Math.exp(-(t - s) / 0.1));
  return k;
}

// ---------------------------------------------------------------- canvas art for the room
function damaskTex(): THREE.CanvasTexture {
  // a tone-on-tone Victorian damask (deep green, a satin motif a shade lighter, a hairline of old gold)
  const S = 1024;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#22331F';
  c.fillRect(0, 0, S, S);
  const palmette = (cx: number, cy: number, s: number, fill: string, line: string) => {
    c.save();
    c.translate(cx, cy);
    for (const sx of [1, -1]) {
      c.save();
      c.scale(sx, 1);
      c.beginPath();
      // the central flame-shaped leaf
      c.moveTo(0, -s);
      c.bezierCurveTo(s * 0.18, -s * 0.7, s * 0.34, -s * 0.45, s * 0.2, -s * 0.12);
      // a scroll out to the side
      c.bezierCurveTo(s * 0.5, -s * 0.3, s * 0.72, -s * 0.05, s * 0.55, s * 0.18);
      c.bezierCurveTo(s * 0.45, s * 0.3, s * 0.32, s * 0.2, s * 0.38, s * 0.1);
      c.bezierCurveTo(s * 0.3, s * 0.32, s * 0.2, s * 0.55, s * 0.08, s * 0.7);
      c.lineTo(0, s * 0.95);
      c.lineTo(0, -s);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = line;
      c.lineWidth = s * 0.012;
      c.stroke();
      // small leaves along the scroll
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.ellipse(s * (0.26 + k * 0.13), -s * (0.55 - k * 0.12), s * 0.05, s * 0.12, 0.6 + k * 0.3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    // the stem and a seed pod
    c.strokeStyle = line;
    c.lineWidth = s * 0.012;
    c.beginPath();
    c.ellipse(0, -s * 0.15, s * 0.07, s * 0.28, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  };
  const fill = '#2A3F27';
  const line = 'rgba(176,140,72,0.45)';
  for (let j = -1; j <= 2; j++)
    for (let i = -1; i <= 2; i++) {
      palmette(i * (S / 2), j * (S / 2), S * 0.2, fill, line);
      palmette(i * (S / 2) + S / 4, j * (S / 2) + S / 4, S * 0.12, fill, line);
    }
  // age: soft mottle (small canvas, scaled up)
  const n = 64;
  const [mc, m] = canvas(n, n);
  const mi = m.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = noiseAt(x, y, 9, 4) * 0.7 + noiseAt(x, y, 3, 5) * 0.3;
      const i = (y * n + x) * 4;
      mi.data[i] = mi.data[i + 1] = mi.data[i + 2] = v > 0.5 ? 255 : 0;
      mi.data[i + 3] = Math.abs(v - 0.5) * 2 * 40;
    }
  m.putImageData(mi, 0, 0);
  c.drawImage(mc, 0, 0, S, S);
  return texture(cv, true, true);
}

function planksTex(): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  const [rv, r] = canvas(S, S);
  const N = 7; // planks across a 1 m tile
  const pw = S / N;
  for (let i = 0; i < N; i++) {
    const base = 0.75 + hash(i * 3.1) * 0.4;
    const len = S * (0.5 + hash(i * 7.7) * 0.5);
    const off = hash(i * 5.3) * S;
    for (let y = -S; y < S * 2; y += len) {
      const yy = y + off;
      const tone = base * (0.85 + hash(i * 13 + y) * 0.3);
      c.fillStyle = `rgb(${Math.round(58 * tone)},${Math.round(34 * tone)},${Math.round(20 * tone)})`;
      c.fillRect(i * pw, yy % S, pw, len);
      c.fillRect(i * pw, (yy % S) - S, pw, len);
    }
  }
  const img = c.getImageData(0, 0, S, S);
  const d = img.data;
  const rimg = r.createImageData(S, S);
  const rd = rimg.data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const px = x % pw;
      const grain = Math.sin((y + noiseAt(x, y, 40, 2) * 60) * 0.35 + Math.floor(x / pw) * 9) * 0.5 + 0.5;
      const k = 0.85 + grain * 0.2 + (noiseAt(x, y, 6, 3) - 0.5) * 0.1;
      const seam = px < 2 || px > pw - 2 ? 0.35 : 1;
      d[i] *= k * seam;
      d[i + 1] *= k * seam;
      d[i + 2] *= k * seam;
      const rv2 = Math.round((0.55 + grain * 0.2) * 255);
      rd[i] = rd[i + 1] = rd[i + 2] = rv2;
      rd[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  r.putImageData(rimg, 0, 0);
  return { map: texture(cv, true, true), rough: texture(rv, false, true) };
}

function woodTex(dark = 1, seed = 1): THREE.CanvasTexture {
  const S = 512;
  const [cv, c] = canvas(S, S);
  const img = c.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const g = Math.sin((x + noiseAt(x, y, 70, seed) * 90) * 0.12) * 0.5 + 0.5;
      const k = (0.75 + g * 0.3 + (noiseAt(x, y, 5, seed + 2) - 0.5) * 0.12) * dark;
      const i = (y * S + x) * 4;
      d[i] = 74 * k;
      d[i + 1] = 36 * k;
      d[i + 2] = 22 * k;
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return texture(cv, true, true);
}

/** the green leather blotter: tooled gold border, darker leather corners */
function blotterTex(): THREE.CanvasTexture {
  const W = 1400;
  const H = 1000;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#21402F';
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = (noiseAt(x, y, 3, 8) - 0.5) * 14 + (noiseAt(x, y, 60, 9) - 0.5) * 18;
      const i = (y * W + x) * 4;
      d[i] += n * 0.7;
      d[i + 1] += n;
      d[i + 2] += n * 0.8;
    }
  c.putImageData(img, 0, 0);
  // tooled gold border
  c.strokeStyle = '#B8924A';
  c.lineWidth = 5;
  c.strokeRect(46, 46, W - 92, H - 92);
  c.lineWidth = 2;
  c.strokeRect(60, 60, W - 120, H - 120);
  c.setLineDash([3, 9]);
  c.strokeRect(72, 72, W - 144, H - 144);
  c.setLineDash([]);
  // leather corner pieces (darker, burgundy-brown)
  c.fillStyle = '#2B1A12';
  for (const [x, y, sx, sy] of [
    [0, 0, 1, 1],
    [W, 0, -1, 1],
    [0, H, 1, -1],
    [W, H, -1, -1],
  ] as const) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + sx * 210, y);
    c.lineTo(x, y + sy * 210);
    c.closePath();
    c.fill();
    c.strokeStyle = '#B8924A';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + sx * 190, y);
    c.lineTo(x, y + sy * 190);
    c.stroke();
  }
  return texture(cv, true, false);
}

/** the blotter's border and corners as paths on a W×H canvas (shared by the colour, the height and the gilt mask) */
function blotterTooling(c: CanvasRenderingContext2D, W: number, H: number, k: number, part: 'lines' | 'corners' | 'cornerLines') {
  if (part === 'lines') {
    c.lineWidth = 5 * k;
    c.strokeRect(46 * k, 46 * k, W - 92 * k, H - 92 * k);
    c.lineWidth = 2 * k;
    c.strokeRect(60 * k, 60 * k, W - 120 * k, H - 120 * k);
    c.setLineDash([3 * k, 9 * k]);
    c.strokeRect(72 * k, 72 * k, W - 144 * k, H - 144 * k);
    c.setLineDash([]);
    return;
  }
  for (const [x, y, sx, sy] of [
    [0, 0, 1, 1],
    [W, 0, -1, 1],
    [0, H, 1, -1],
    [W, H, -1, -1],
  ] as const) {
    c.beginPath();
    if (part === 'corners') {
      c.moveTo(x, y);
      c.lineTo(x + sx * 210 * k, y);
      c.lineTo(x, y + sy * 210 * k);
      c.closePath();
      c.fill();
    } else {
      c.lineWidth = 3 * k;
      c.moveTo(x + sx * 190 * k, y);
      c.lineTo(x, y + sy * 190 * k);
      c.stroke();
    }
  }
}

/** the blotter as leather (BLOTTER): colour, a normal map from the grain's height, and one map with roughness in
 *  green and metalness in blue (the gilt). Everything comes from hashes of the pixel, so it is the same every build */
function blotterLeather(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; orm: THREE.CanvasTexture } {
  const B = BLOTTER;
  const W = B.px;
  const H = Math.round((B.px * 1000) / 1400);
  const k = W / 1400;
  const N = W * H;
  // masks: the gilt lines (soft, so the press has a slope) and the corner pieces
  const mask = (draw: (c: CanvasRenderingContext2D) => void, blur: number) => {
    const [mc, m] = canvas(W, H);
    m.fillStyle = '#000';
    m.fillRect(0, 0, W, H);
    m.fillStyle = '#fff';
    m.strokeStyle = '#fff';
    if (blur > 0) m.filter = `blur(${blur}px)`;
    draw(m);
    m.filter = 'none';
    return m.getImageData(0, 0, W, H).data;
  };
  const lines = mask((m) => (blotterTooling(m, W, H, k, 'lines'), blotterTooling(m, W, H, k, 'cornerLines')), 0);
  const press = mask((m) => (blotterTooling(m, W, H, k, 'lines'), blotterTooling(m, W, H, k, 'cornerLines')), 1.6 * k);
  const corner = mask((m) => blotterTooling(m, W, H, k, 'corners'), 1.2 * k);
  // the grain: jittered cell points (a pebble each); F1 is the distance to the nearest, F2 to the next
  const cs = B.pebble;
  const gw = Math.ceil(W / cs) + 2;
  const gh = Math.ceil(H / cs) + 2;
  const px = new Float32Array(gw * gh);
  const py = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      px[j * gw + i] = i - 1 + 0.12 + 0.76 * hash2(i, j, 41);
      py[j * gw + i] = j - 1 + 0.12 + 0.76 * hash2(i, j, 43);
    }
  const height = new Float32Array(N);
  const creaseA = new Float32Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const gx = x / cs;
      const gy = y / cs;
      const ci = Math.floor(gx) + 1;
      const cj = Math.floor(gy) + 1;
      let f1 = 9;
      let f2 = 9;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const q = (cj + dj) * gw + ci + di;
          const dx = px[q] - gx;
          const dy = py[q] - gy;
          const dd = dx * dx + dy * dy;
          if (dd < f1) {
            f2 = f1;
            f1 = dd;
          } else if (dd < f2) f2 = dd;
        }
      const e = Math.sqrt(f2) - Math.sqrt(f1);
      // 1 in the crease between two pebbles, 0 on a pebble's top
      const cr = 1 - Math.min(1, e / 0.42);
      const groove = cr * cr;
      // a few long wrinkles across the grain, and a slow swell so the sheen is never one even patch
      const w1 = 1 - Math.abs(2 * (noiseAt(x, y, 110 * k, 51) * 0.8 + noiseAt(x, y, 31 * k, 52) * 0.2) - 1);
      const wrinkle = Math.pow(w1, 24);
      const swell = noiseAt(x, y, 260 * k, 53) - 0.5;
      const i = y * W + x;
      creaseA[i] = Math.min(1, groove + 0.12 * wrinkle);
      height[i] = (1 - groove) * (0.75 + 0.25 * (1 - f1)) - B.crease * wrinkle + 2.2 * swell - B.gold.press * (press[i * 4] / 255) + B.corner * (corner[i * 4] / 255);
    }
  const [cv, c] = canvas(W, H);
  const [nc, n] = canvas(W, H);
  const [oc, o] = canvas(W, H);
  const cimg = c.createImageData(W, H);
  const nimg = n.createImageData(W, H);
  const oimg = o.createImageData(W, H);
  const cd = cimg.data;
  const nd = nimg.data;
  const od = oimg.data;
  const rgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const green = rgb('#21402F');
  const dark = rgb('#2B1A12');
  const gilt = rgb(B.gold.color);
  const bare = rgb(B.gold.bare);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const j = i * 4;
      const cr = creaseA[i];
      const co = corner[j] / 255;
      const tone = (noiseAt(x, y, 3 * k, 8) - 0.5) * 10 + (noiseAt(x, y, 60 * k, 9) - 0.5) * 18;
      const shade = 1 - B.shade * cr;
      let r = (green[0] + (dark[0] - green[0]) * co + tone * 0.7) * shade;
      let g = (green[1] + (dark[1] - green[1]) * co + tone) * shade;
      let b = (green[2] + (dark[2] - green[2]) * co + tone * 0.8) * shade;
      // the gilt: rubbed off in patches and thinner in the creases, bare pressed leather under it
      const line = lines[j] / 255;
      const rub = noiseAt(x, y, 22 * k, 61) * 0.6 + noiseAt(x, y, 5 * k, 62) * 0.4;
      const kept = line * Math.min(1, Math.max(0, (rub - B.gold.worn * 0.9) / 0.18)) * (1 - 0.5 * cr);
      r += (bare[0] - r) * line * 0.7;
      g += (bare[1] - g) * line * 0.7;
      b += (bare[2] - b) * line * 0.7;
      r += (gilt[0] - r) * kept;
      g += (gilt[1] - g) * kept;
      b += (gilt[2] - b) * kept;
      cd[j] = r;
      cd[j + 1] = g;
      cd[j + 2] = b;
      cd[j + 3] = 255;
      // the middle is polished by hands and paper; the edges keep their tooth
      const u = x / W - 0.5;
      const v = y / H - 0.5;
      const mid = Math.max(0, 1 - (u * u + v * v) / 0.16);
      let rough = B.rough[0] + (B.rough[1] - B.rough[0]) * cr - B.wear * mid + (noiseAt(x, y, 90 * k, 63) - 0.5) * 0.08;
      rough += (B.gold.rough - rough) * kept;
      od[j] = 255;
      od[j + 1] = Math.round(255 * Math.min(1, Math.max(0.05, rough)));
      od[j + 2] = Math.round(255 * B.gold.metal * kept);
      od[j + 3] = 255;
      // the normal from the height (the canvas's rows run down, the texture's v runs up)
      const xl = x > 0 ? i - 1 : i;
      const xr = x < W - 1 ? i + 1 : i;
      const yu = y > 0 ? i - W : i;
      const yd = y < H - 1 ? i + W : i;
      const nx = -(height[xr] - height[xl]);
      const ny = height[yd] - height[yu];
      const il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      nd[j] = Math.round(255 * (0.5 + 0.5 * nx * il));
      nd[j + 1] = Math.round(255 * (0.5 + 0.5 * ny * il));
      nd[j + 2] = Math.round(255 * (0.5 + 0.5 * il));
      nd[j + 3] = 255;
    }
  c.putImageData(cimg, 0, 0);
  n.putImageData(nimg, 0, 0);
  o.putImageData(oimg, 0, 0);
  return { map: texture(cv, true, false), normal: texture(nc, false, false), orm: texture(oc, false, false) };
}

/** the glass: a reeded frosted panel, its glow brightest where the light behind it is */
function glassTex(): { emis: THREE.CanvasTexture; normal: THREE.DataTexture } {
  const W = 512;
  const H = 768;
  const [cv, c] = canvas(W, H);
  const img = c.createImageData(W, H);
  const d = img.data;
  const reeds = 36;
  const nd = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / H;
      const ph = (u * reeds) % 1;
      const reed = 0.8 + 0.2 * Math.cos((ph - 0.5) * Math.PI * 2);
      // a soft hot spot low-centre (the light behind), falling off to the frame
      const r = Math.hypot((u - 0.5) * 1.3, (v - 0.62) * 0.9);
      const glow = Math.exp(-r * r * 3.2) * 0.85 + 0.25;
      const frost = 0.92 + (noiseAt(x, y, 2, 11) - 0.5) * 0.12;
      const k = reed * glow * frost;
      const i = (y * W + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = Math.min(255, Math.round(k * 255));
      d[i + 3] = 255;
      // normal: tilt across each reed
      const nx = Math.sin((ph - 0.5) * Math.PI) * 0.55;
      nd[i] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[i + 1] = 128;
      nd[i + 2] = 255;
      nd[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const normal = new THREE.DataTexture(nd, W, H, THREE.RGBAFormat);
  normal.needsUpdate = true;
  normal.colorSpace = THREE.NoColorSpace;
  normal.generateMipmaps = true;
  normal.minFilter = THREE.LinearMipmapLinearFilter;
  normal.magFilter = THREE.LinearFilter;
  return { emis: texture(cv, false), normal };
}

// ---------------------------------------------------------------- the dame's cut-out (shadow caster)
class DameCutout {
  // drawn in "dame units" (1 = the crown of her head; her hat rises above), facing +x (toward the door)
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private armU = new THREE.Group();
  private armL = new THREE.Group();
  private hand = new THREE.Group();
  private jawG = new THREE.Group();
  private plumes: THREE.Group[] = [];
  constructor() {
    // never drawn to the camera (no colour, no depth), but it renders into the shadow maps
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
    const smooth = (pts: [number, number][]) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      sh.splineThru(pts.slice(1).concat([pts[0]]).map(([x, y]) => new THREE.Vector2(x, y)));
      return sh;
    };
    // a closed Catmull-Rom outline as Béziers, with sharp corners where a point's third value is 1
    // (the profile's nose tip, lips and chin keep their edge; the cranium stays round)
    const profile = (pts: [number, number, number?][]) => {
      const sh = new THREE.Shape();
      const n = pts.length;
      const at = (i: number) => pts[((i % n) + n) % n];
      sh.moveTo(at(0)[0], at(0)[1]);
      for (let i = 0; i < n; i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        const k1 = p1[2] ? 0 : 1 / 6, k2 = p2[2] ? 0 : 1 / 6;
        sh.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k1, p1[1] + (p2[1] - p0[1]) * k1, p2[0] - (p3[0] - p1[0]) * k2, p2[1] - (p3[1] - p1[1]) * k2, p2[0], p2[1]);
      }
      return sh;
    };
    const poly = (pts: [number, number][]) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (const [x, y] of pts.slice(1)) sh.lineTo(x, y);
      sh.closePath();
      return sh;
    };
    const mesh = (shape: THREE.Shape, parent: THREE.Object3D) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 18), mat);
      m.castShadow = true;
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    this.group.add(this.body);
    // the skirt: falls nearly straight in front, a great bustle behind, a little train
    mesh(
      smooth([
        [0.05, 0.57],
        [0.1, 0.45],
        [0.14, 0.25],
        [0.17, 0.08],
        [0.19, 0.0],
        [-0.33, 0.0],
        [-0.27, 0.04],
        [-0.24, 0.16],
        [-0.25, 0.3],
        [-0.29, 0.43],
        [-0.27, 0.5],
        [-0.17, 0.55],
        [-0.07, 0.57],
      ]),
      this.body,
    );
    // the bodice: tiny waist, full bust forward, straight back
    mesh(
      smooth([
        [-0.06, 0.56],
        [0.05, 0.56],
        [0.07, 0.62],
        [0.1, 0.7],
        [0.085, 0.76],
        [0.045, 0.8],
        [-0.04, 0.81],
        [-0.075, 0.76],
        [-0.065, 0.66],
      ]),
      this.body,
    );
    // neck
    mesh(poly([[-0.018, 0.79], [0.022, 0.79], [0.024, 0.86], [-0.016, 0.86]]), this.body);
    // the head: profile toward +x (brow, nose, lips, chin), a chignon behind
    this.head.position.set(0, 0.85, 0);
    this.body.add(this.head);
    // the head, cut for a hinged jaw (a shadow puppet's mouth on a thread): a grande dame's profile (high
    // brow, a straight nose, full lips, a firm chin). The upper head keeps the brow, nose, upper lip, the
    // throat and the back of the head; the jaw (the lower lip and the chin) hangs from a hinge just behind
    // the mouth's corner and tucks under the cheek, so the lips part in a wedge when it drops
    mesh(
      profile([
        [DAME_MOUTH[0], DAME_MOUTH[1], 1],
        [0.053, 0.0615, 1],
        [0.0572, 0.0662],
        [0.0545, 0.0718, 1],
        [0.0556, 0.0776],
        [0.0624, 0.0842, 1],
        [0.0508, 0.0995],
        [0.0525, 0.1118],
        [0.0455, 0.128],
        [0.0215, 0.1452],
        [-0.02, 0.1458],
        [-0.0505, 0.1118],
        [-0.0555, 0.075],
        [-0.036, 0.04],
        [-0.03, 0.0, 1],
        [0.012, 0.0, 1],
        [0.018, 0.02],
        [0.03, 0.03],
        [0.036, 0.046],
      ]),
      this.head,
    );
    this.jawG.position.set(DAME_HINGE[0], DAME_HINGE[1], 0);
    this.head.add(this.jawG);
    const jawMesh = mesh(
      profile([
        [DAME_MOUTH[0], DAME_MOUTH[1], 1],
        [0.053, 0.0612, 1],
        [0.0556, 0.0578],
        [0.0512, 0.0522, 1],
        [0.0542, 0.0442],
        [0.0498, 0.0352, 1],
        [0.035, 0.028],
        [0.024, 0.036],
        [0.02, 0.056],
        [0.024, 0.071, 1],
      ]),
      this.jawG,
    );
    jawMesh.position.set(-DAME_HINGE[0], -DAME_HINGE[1], 0);
    mesh(smooth([[-0.05, 0.07], [-0.095, 0.085], [-0.1, 0.115], [-0.07, 0.13], [-0.04, 0.12]]), this.head);
    // the hat: a broad brim cocked up in front, a crown, a bow, three towering ostrich plumes sweeping back
    mesh(
      smooth([
        [-0.17, 0.12],
        [-0.02, 0.135],
        [0.14, 0.16],
        [0.21, 0.19],
        [0.17, 0.2],
        [0.02, 0.17],
        [-0.15, 0.145],
      ]),
      this.head,
    );
    mesh(smooth([[-0.07, 0.14], [0.08, 0.16], [0.075, 0.22], [0.02, 0.24], [-0.05, 0.22]]), this.head);
    mesh(smooth([[0.05, 0.2], [0.1, 0.24], [0.08, 0.27], [0.04, 0.23], [0.0, 0.27], [-0.02, 0.24]]), this.head);
    const plume = (len: number, bend: number, wid: number) => {
      // a curling feather: a spine bending back, barbs either side, a ragged edge
      const n = 22;
      const L: [number, number][] = [];
      const R: [number, number][] = [];
      let x = 0;
      let y = 0;
      let a = Math.PI / 2;
      const step = len / n;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const w = wid * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.05)) * (0.82 + 0.18 * Math.sin(i * 2.7));
        const nx = -Math.sin(a);
        const ny = Math.cos(a);
        L.push([x + nx * w, y + ny * w]);
        R.push([x - nx * w, y - ny * w]);
        a += (bend / n) * (0.5 + u * 1.4);
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
      }
      const g = new THREE.Group();
      mesh(poly([...L, ...R.reverse()]), g);
      return g;
    };
    for (const [px, py, len, bend, wid, rot] of [
      [0.03, 0.22, 0.42, 2.1, 0.05, -0.05],
      [0.0, 0.23, 0.36, 2.5, 0.045, 0.2],
      [0.05, 0.22, 0.3, 1.6, 0.04, -0.35],
    ] as const) {
      const p = plume(len, bend, wid);
      p.position.set(px, py, 0);
      p.rotation.z = rot;
      this.head.add(p);
      this.plumes.push(p);
    }
    // the hand on her hip (back arm, akimbo)
    mesh(poly([[-0.05, 0.79], [-0.12, 0.7], [-0.06, 0.6], [-0.035, 0.62], [-0.08, 0.69], [-0.03, 0.76]]), this.body);
    // the MC arm: a leg-of-mutton sleeve, a slim forearm, an open gloved hand
    this.armU.position.set(0.02, 0.785, 0);
    this.body.add(this.armU);
    mesh(smooth([[-0.035, 0.0], [-0.05, -0.05], [-0.035, -0.12], [-0.015, -0.17], [0.015, -0.17], [0.035, -0.11], [0.045, -0.04], [0.03, 0.01]]), this.armU);
    this.armL.position.set(0, -0.165, 0);
    this.armU.add(this.armL);
    mesh(poly([[-0.015, 0.0], [-0.011, -0.15], [0.011, -0.15], [0.016, 0.0]]), this.armL);
    this.hand.position.set(0, -0.15, 0);
    this.armL.add(this.hand);
    mesh(
      poly([
        [-0.012, 0.0],
        [-0.028, -0.025],
        [-0.016, -0.022],
        [-0.014, -0.05],
        [-0.006, -0.05],
        [-0.004, -0.058],
        [0.003, -0.057],
        [0.006, -0.053],
        [0.012, -0.05],
        [0.016, -0.02],
        [0.012, 0.0],
      ]),
      this.hand,
    );
  }
  set(p: DamePose, time: number) {
    this.body.rotation.z = p.lean * 0.1;
    this.head.rotation.z = p.nod * 0.2 + p.arm * 0.08;
    this.jawG.rotation.z = -DAME_JAW_MAX * clamp01(p.jaw ?? 0);
    // the arm: 0 hangs by her side, 1 flung up and out toward +x (presenting the door); the caller
    // performs it (no idle wobble of its own)
    this.armU.rotation.z = lerp(0.12, 2.25, p.arm);
    this.armL.rotation.z = lerp(0.18, 0.1, p.arm) + (p.elbow ?? 0);
    this.hand.rotation.z = lerp(0.1, -0.35, p.arm) + (p.wrist ?? 0);
    // the plumes: a slow drift in the room's air, and the follow-through the caller springs after her head
    this.plumes.forEach((pl, i) => {
      const drift = Math.sin(time * (0.55 + i * 0.13) + i * 1.7) * 0.035 * (0.3 + p.plume);
      pl.rotation.z = [-0.05, 0.2, -0.35][i] + drift + (p.plumeLag ?? 0) * [1, 1.25, 0.8][i];
    });
  }
}

// ---------------------------------------------------------------- motes in the lamp beam
/**
 * Dust motes that only shine where the lamp's cone lights them (and fade
 * with distance from the bulb), posed in the vertex shader from uTime, with
 * their own smooth bokeh (like dust.ts, but lit by the key light).
 */
class Motes {
  readonly points: THREE.Points;
  readonly u: Record<string, THREE.IUniform>;
  constructor(lens: Record<string, THREE.IUniform>, n: number, box: THREE.Box3) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const sz = box.getSize(new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      pos[i * 3] = box.min.x + hash(i * 1.31 + 0.1) * sz.x;
      pos[i * 3 + 1] = box.min.y + hash(i * 2.17 + 0.2) * sz.y;
      pos[i * 3 + 2] = box.min.z + hash(i * 3.73 + 0.3) * sz.z;
      seed[i] = hash(i * 5.91 + 0.4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.u = {
      ...lens,
      uTime: { value: 0 },
      uAmt: { value: 1 },
      uColor: { value: new THREE.Color(HC.lampHot) },
      uLampPos: { value: new THREE.Vector3() },
      uLampDir: { value: new THREE.Vector3(0, -1, 0) },
      uCone: { value: new THREE.Vector2(Math.cos(0.95), Math.cos(0.6)) },
      uBoxMin: { value: box.min.clone() },
      uBoxSize: { value: sz.clone() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj;
        uniform vec3 uLampPos, uLampDir, uBoxMin, uBoxSize;
        uniform vec2 uCone;
        varying float vA; varying float vSoft;
        void main(){
          vec3 p = position;
          // slow Brownian drift, wrapped in the box
          p.x += sin(uTime*0.21 + seed*40.0)*0.03 + uTime*0.004*(seed-0.5);
          p.y += sin(uTime*0.17 + seed*23.0)*0.02 + uTime*0.006*(seed-0.3);
          p.z += cos(uTime*0.19 + seed*31.0)*0.03;
          p = uBoxMin + mod(p - uBoxMin, uBoxSize);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vec3 L = wp.xyz - uLampPos;
          float d = length(L);
          float cone = smoothstep(uCone.x, uCone.y, dot(L / max(d, 1e-4), uLampDir));
          float lit = cone / (1.0 + d*d*6.0);
          vec4 mv = uBaseView * wp;
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          float core = (0.6 + 1.4*seed) * uPxH * 0.0009 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 120.0);
          // twinkle: a mote catches the light as it turns
          float tw = 0.55 + 0.45*sin(uTime*(1.5 + seed*3.0) + seed*60.0);
          vA = lit * tw * (0.3 + 0.7*fract(seed*7.3)) * clamp((core*core)/(size*size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if (z < 0.08) vA = 0.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAmt; varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r>1.0) discard;
          float fall = mix(1.0 - r*r, 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(uColor * vA * uAmt * fall * 3.0, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
}

// ---------------------------------------------------------------- the office
export class HcOffice {
  readonly group = new THREE.Group();
  /** the machine's side of the door (coda): lit blue, only seen through the gap */
  readonly behind = new THREE.Group();
  lights!: {
    key: THREE.SpotLight;
    fill: THREE.HemisphereLight;
    door: THREE.RectAreaLight;
    doorFloor: THREE.RectAreaLight;
    lime: THREE.SpotLight;
    behind: THREE.PointLight;
    bounce: THREE.PointLight;
    rim: THREE.DirectionalLight;
  };
  private props = new Map<PropKey, THREE.Object3D>();
  private lampRoot = new THREE.Group();
  private lampInst: ModelInstance | null = null;
  private lampEmissive: THREE.MeshStandardMaterial[] = [];
  private chainParts: { o: THREE.Object3D; p: THREE.Vector3 }[] = [];
  private lampScale = 1;
  private bulbLocal = new THREE.Vector3(0, 0.33, 0.02);
  private keyTarget = new THREE.Object3D();
  private limeTarget = new THREE.Object3D();
  private glassMat!: THREE.MeshStandardMaterial;
  private behindMat!: THREE.MeshBasicMaterial;
  private doorLeaf = new THREE.Group();
  /** the leaf's shut place: its centre-plane hinge line on the doorway's left edge */
  private leafHinge = new THREE.Vector3();
  private letters: Text3D | null = null;
  private motes: Motes | null = null;
  private dame = new DameCutout();
  private flapPivot = new THREE.Group();
  private mouthLocal = new THREE.Vector3();
  private mouthDir = new THREE.Vector3(-0.55, -0.15, 0.82).normalize();
  private wallMats: THREE.MeshStandardMaterial[] = [];
  private jolters: { obj: THREE.Object3D; y: number; seed: number }[] = [];
  private constructor(readonly cin: Cinema) {}

  static async create(cin: Cinema, opts: OfficeOpts = {}): Promise<HcOffice> {
    const o = new HcOffice(cin);
    await artReady();
    await o.build(opts);
    return o;
  }

  private want(opts: OfficeOpts, k: PropKey) {
    return opts.props?.[k] ?? true;
  }

  private async build(opts: OfficeOpts) {
    const cin = this.cin;
    initArea();
    enableShadows(cin.renderer);
    const G = this.group;
    const O = OFFICE;

    // ---------------- lights
    const key = new THREE.SpotLight(HC.lamp, 0, 6, KEY_POOL.angle, KEY_POOL.soft, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(opts.shadowSize ?? 2048, opts.shadowSize ?? 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.camera.near = 0.03;
    key.shadow.camera.far = 6;
    key.shadow.radius = 3;
    key.target = this.keyTarget;
    G.add(key, this.keyTarget);
    const fill = new THREE.HemisphereLight(FILL.sky, FILL.ground, 0.6);
    G.add(fill);
    const door = new THREE.RectAreaLight(HC.cherenkov, 0, O.door.glassW, O.door.glassY1 - O.door.glassY0);
    door.position.set(O.door.x, (O.door.glassY0 + O.door.glassY1) / 2, O.wallZ + 0.02);
    door.lookAt(O.door.x, (O.door.glassY0 + O.door.glassY1) / 2, 5);
    G.add(door);
    // the light that leaks under and round the door onto the floorboards
    const doorFloor = new THREE.RectAreaLight(HC.cherenkov, 0, O.door.w * 0.9, 0.05);
    doorFloor.position.set(O.door.x, O.floorY + 0.03, O.wallZ + 0.01);
    doorFloor.lookAt(O.door.x, O.floorY + 0.03, 5);
    G.add(doorFloor);
    const lime = new THREE.SpotLight(0xffd9a8, 0, 14, LIME_ANGLE, 0.5, 2);
    lime.castShadow = true;
    lime.shadow.mapSize.set(2048, 2048);
    lime.shadow.camera.near = 0.5;
    lime.shadow.camera.far = 12;
    lime.shadow.bias = -0.0005;
    lime.position.set(LIME_POS.x, LIME_POS.y, LIME_POS.z);
    lime.target = this.limeTarget;
    this.limeTarget.position.set(O.door.x - 0.4, 0.7, O.wallZ);
    G.add(lime, this.limeTarget);
    const behind = new THREE.PointLight(HC.cherenkov, 0, 4, 2);
    behind.position.set(O.door.x, 0.6, O.wallZ - 0.5);
    G.add(behind);
    // the lamp's pool bounces off the blotter and paper: a faint warm wash on the walls and the desk's flanks
    const bounce = new THREE.PointLight(0xffb070, 0, 5, 2);
    bounce.position.set(LAMP_AIM.x - 0.2, 0.9, LAMP_AIM.z + 0.4);
    G.add(bounce);
    const rim = new THREE.DirectionalLight(RIM.color, 0);
    rim.position.set(LAMP_AIM.x + RIM.from[0], RIM.from[1], LAMP_AIM.z + RIM.from[2]);
    rim.target.position.copy(LAMP_AIM);
    G.add(rim, rim.target);
    this.lights = { key, fill, door, doorFloor, lime, behind, bounce, rim };

    // ---------------- room
    if (this.want(opts, 'room')) {
      const room = new THREE.Group();
      const dam = damaskTex();
      const wallH = O.ceilY - O.floorY;
      const wainY = O.floorY + 0.95;
      const mkWall = (w: number, h: number, rep: [number, number]) => {
        const t = dam.clone();
        t.needsUpdate = true;
        t.repeat.set(rep[0], rep[1]);
        const m = officeMat(cin, { map: t, roughness: 0.85, env: 0.04 });
        this.wallMats.push(m);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        mesh.receiveShadow = true;
        return mesh;
      };
      // back wall: papered above the wainscot, with a hole for the door
      const dx0 = O.door.x - O.door.w / 2 - 0.09;
      const dx1 = O.door.x + O.door.w / 2 + 0.09;
      const dTop = O.floorY + O.door.h + 0.09;
      const paperH = O.ceilY - wainY;
      const segs: [number, number, number, number][] = [
        // [x0, x1, y0, y1]
        [-O.wallX, dx0, wainY, O.ceilY],
        [dx1, O.wallX, wainY, O.ceilY],
        [dx0, dx1, dTop, O.ceilY],
      ];
      for (const [x0, x1, y0, y1] of segs) {
        const w = x1 - x0;
        const h = y1 - y0;
        const m = mkWall(w, h, [w / 0.55, h / 0.55]);
        (m.material as THREE.MeshStandardMaterial).map!.offset.set(x0 / 0.55, y0 / 0.55);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, O.wallZ);
        room.add(m);
      }
      void paperH;
      // wainscot: mahogany panels below the dado rail
      const wood = woodTex(0.75, 3);
      const wainMat = officeMat(cin, { map: wood, roughness: 0.45, env: 0.12 });
      const panel = (x0: number, x1: number, z: number, rotY = 0) => {
        const w = x1 - x0;
        if (w <= 0.01) return;
        const g = new THREE.Group();
        const back = new THREE.Mesh(new THREE.BoxGeometry(w, wainY - O.floorY, 0.02), wainMat);
        back.position.set(0, (wainY + O.floorY) / 2, 0);
        back.receiveShadow = true;
        g.add(back);
        const n = Math.max(1, Math.round(w / 0.55));
        for (let i = 0; i < n; i++) {
          const pw = w / n;
          const raised = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.1, wainY - O.floorY - 0.32, 0.018), wainMat);
          raised.position.set(-w / 2 + pw * (i + 0.5), (wainY + O.floorY) / 2 + 0.03, 0.012);
          raised.receiveShadow = true;
          g.add(raised);
        }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, 0.04), wainMat);
        rail.position.set(0, wainY, 0.012);
        g.add(rail);
        const skirting = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.03), wainMat);
        skirting.position.set(0, O.floorY + 0.08, 0.01);
        g.add(skirting);
        g.position.set((x0 + x1) / 2, 0, z);
        g.rotation.y = rotY;
        room.add(g);
      };
      panel(-O.wallX, dx0, O.wallZ + 0.01);
      panel(dx1, O.wallX, O.wallZ + 0.01);
      // picture rail
      const pr = new THREE.Mesh(new THREE.BoxGeometry(O.wallX * 2, 0.03, 0.03), wainMat);
      pr.position.set(0, O.floorY + 2.35, O.wallZ + 0.015);
      room.add(pr);
      // side walls
      for (const sx of [-1, 1]) {
        const d = 6;
        const m = mkWall(d, wallH, [d / 0.55, wallH / 0.55]);
        m.position.set(sx * O.wallX, (O.floorY + O.ceilY) / 2, O.wallZ + d / 2);
        m.rotation.y = (-sx * Math.PI) / 2;
        room.add(m);
      }
      // floor
      const pl = planksTex();
      pl.map.repeat.set(7, 7);
      pl.rough.repeat.set(7, 7);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), officeMat(cin, { map: pl.map, roughnessMap: pl.rough, roughness: 1, env: 0.1 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, O.floorY, O.wallZ + 3.5);
      floor.receiveShadow = true;
      room.add(floor);
      // ceiling
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), officeMat(cin, { color: 0x1a1410, roughness: 1, env: 0.02 }));
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, O.ceilY, O.wallZ + 3.5);
      room.add(ceil);
      G.add(room);
      this.props.set('room', room);
    }

    // ---------------- the MACHINE door
    if (this.want(opts, 'door')) {
      const dg = new THREE.Group();
      const wood = woodTex(0.85, 5);
      const woodMat = officeMat(cin, { map: wood, roughness: 0.42, env: 0.14 });
      const D = O.door;
      // architrave
      const arch = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), woodMat);
        m.position.set(x, y, O.wallZ + 0.02);
        m.castShadow = m.receiveShadow = true;
        dg.add(m);
      };
      arch(0.09, D.h + 0.09, D.x - D.w / 2 - 0.045, O.floorY + (D.h + 0.09) / 2);
      arch(0.09, D.h + 0.09, D.x + D.w / 2 + 0.045, O.floorY + (D.h + 0.09) / 2);
      arch(D.w + 0.18, 0.11, D.x, O.floorY + D.h + 0.045);
      // the leaf, hinged on its left edge
      this.leafHinge.set(D.x - D.w / 2, 0, O.wallZ - 0.01);
      this.doorLeaf.position.copy(this.leafHinge);
      dg.add(this.doorLeaf);
      const leaf = new THREE.Group();
      leaf.position.set(D.w / 2, 0, 0);
      this.doorLeaf.add(leaf);
      const T = LEAF_T;
      const stile = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, T), woodMat);
        m.position.set(x, y, 0);
        m.castShadow = m.receiveShadow = true;
        leaf.add(m);
      };
      const gw = D.glassW;
      const gy0 = D.glassY0;
      const gy1 = D.glassY1;
      // stiles and rails round the glass, a solid panelled lower half
      stile((D.w - gw) / 2, D.h, -D.w / 2 + (D.w - gw) / 4, O.floorY + D.h / 2);
      stile((D.w - gw) / 2, D.h, D.w / 2 - (D.w - gw) / 4, O.floorY + D.h / 2);
      stile(gw, O.floorY + D.h - gy1, 0, (gy1 + O.floorY + D.h) / 2);
      stile(gw, gy0 - O.floorY, 0, (gy0 + O.floorY) / 2);
      // lower raised panels
      for (const py of [O.floorY + 0.32, O.floorY + 0.78]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(gw - 0.08, 0.36, 0.012), woodMat);
        m.position.set(0, py, T / 2 + 0.004);
        m.receiveShadow = true;
        leaf.add(m);
      }
      // the glass: reeded, frosted, glowing from behind
      const gt = glassTex();
      this.glassMat = officeMat(cin, {
        color: 0x0b1424,
        roughness: 0.18,
        metalness: 0,
        emissive: new THREE.Color(HC.cherenkov),
        emissiveMap: gt.emis,
        emissiveIntensity: 1,
        normalMap: gt.normal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        env: 0.35,
      });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, gy1 - gy0), this.glassMat);
      glass.position.set(0, (gy0 + gy1) / 2, 0.004);
      glass.receiveShadow = true;
      leaf.add(glass);
      // gold leaf lettering, shaded black (sign-writer style)
      const tx = text3d(WORDS.door, {
        font: 'display',
        size: 0.082,
        color: HC.gilt,
        letterSpacing: 0.06,
        anchorX: 'center',
        anchorY: 'middle',
        outlineWidth: '6%',
        outlineColor: 0x120c06,
      });
      tx.position.set(0, gy1 - DOOR_LETTER_DROP, 0.008);
      leaf.add(tx);
      this.letters = tx;
      // brass knob and plate
      const brass = brassMat(cin);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), brass);
      knob.position.set(D.w / 2 - 0.08, O.floorY + 0.98, T / 2 + 0.035);
      knob.castShadow = true;
      leaf.add(knob);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.006), brass);
      plate.position.set(D.w / 2 - 0.08, O.floorY + 0.98, T / 2 + 0.003);
      leaf.add(plate);
      // the machine's side: a bright blue room seen only through the gap
      this.behindMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(HC.cherenkov).multiplyScalar(2.5) });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), this.behindMat);
      back.position.set(D.x, O.floorY + 1.4, O.wallZ - 0.9);
      this.behind.add(back);
      dg.add(this.behind);
      G.add(dg);
      this.props.set('door', dg);
    }

    // ---------------- desk (real model, real scale)
    if (this.want(opts, 'desk')) {
      const m = await tryModel('desk');
      const dg = new THREE.Group();
      if (m) {
        const inst = m.instance();
        const root = inst.root;
        root.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(root, true);
        const s = O.deskH / (b.max.y - b.min.y);
        root.scale.multiplyScalar(s);
        const c = b.getCenter(new THREE.Vector3());
        root.position.set(-c.x * s, -b.max.y * s, -c.z * s);
        restyle(root, cin, { env: 0.12 });
        dg.add(root);
      } else {
        const top = new THREE.Mesh(new THREE.BoxGeometry(O.deskW, 0.04, O.deskD), officeMat(cin, { color: HC.mahogany }));
        top.position.y = -0.02;
        dg.add(top);
      }
      G.add(dg);
      this.props.set('desk', dg);
    }

    // ---------------- blotter
    if (this.want(opts, 'blotter')) {
      const leather = BLOTTER.on ? blotterLeather() : null;
      const blMat = leather
        ? officeMat(cin, {
            map: leather.map,
            normalMap: leather.normal,
            normalScale: new THREE.Vector2(BLOTTER.relief, BLOTTER.relief),
            roughnessMap: leather.orm,
            metalnessMap: leather.orm,
            roughness: 1,
            metalness: 1,
            env: 0.06,
          })
        : officeMat(cin, { map: blotterTex(), roughness: 0.62, env: 0.06 });
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.004, 0.38), blMat);
      bl.position.copy(O.slots.blotter).setY(0.002);
      bl.receiveShadow = true;
      bl.castShadow = true;
      G.add(bl);
      this.props.set('blotter', bl);
    }

    // ---------------- the lamp (real model) = the key light's body
    if (this.want(opts, 'lamp')) {
      const m = await tryModel('lamp');
      this.lampRoot.position.copy(O.slots.lamp);
      this.lampRoot.rotation.y = LAMP_YAW;
      if (m) {
        const inst = m.instance();
        this.lampInst = inst;
        const root = inst.root;
        root.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(root, true);
        const H = 0.42;
        const s = H / (b.max.y - b.min.y);
        root.scale.multiplyScalar(s);
        this.lampScale = s;
        const c = b.getCenter(new THREE.Vector3());
        root.position.set(-c.x * s, -b.min.y * s, -c.z * s);
        // the pull chain's parts (they drop a little on the click)
        root.traverse((ob) => {
          if (/chain|Platonic/i.test(ob.name) && !(ob as THREE.Mesh).isMesh) this.chainParts.push({ o: ob, p: ob.position.clone() });
        });
        // find the shade: the widest mesh near the top; the bulb sits under its middle
        root.updateMatrixWorld(true);
        let shadeBox: THREE.Box3 | null = null;
        let best = 0;
        root.traverse((ob) => {
          const me = ob as THREE.Mesh;
          if (!me.isMesh) return;
          const bb = new THREE.Box3().setFromObject(me, true);
          const w = bb.max.x - bb.min.x;
          if (bb.min.y > H * 0.55 && w > best) {
            best = w;
            shadeBox = bb;
          }
        });
        if (shadeBox) {
          const sb = shadeBox as THREE.Box3;
          this.bulbLocal.set((sb.min.x + sb.max.x) / 2, sb.min.y + (sb.max.y - sb.min.y) * 0.25, (sb.min.z + sb.max.z) / 2 + 0.01);
        }
        // the shade's meshes: everything whose bounds sit inside the shade's box
        const shadeMeshes = new Set<THREE.Mesh>();
        if (shadeBox) {
          const sb = (shadeBox as THREE.Box3).clone().expandByScalar(0.004);
          root.traverse((ob) => {
            const me = ob as THREE.Mesh;
            if (!me.isMesh) return;
            const bb = new THREE.Box3().setFromObject(me, true);
            if (sb.containsBox(bb) && bb.max.x - bb.min.x > (sb.max.x - sb.min.x) * 0.5) shadeMeshes.add(me);
          });
        }
        root.traverse((ob) => {
          const me = ob as THREE.Mesh;
          if (!me.isMesh) return;
          const src = me.material as THREE.MeshStandardMaterial;
          if (shadeMeshes.has(me)) {
            // cased green glass: deep green outside, a glossy coat, a faint glow of the bulb through it
            const sm = new THREE.MeshPhysicalMaterial({
              map: src.map,
              color: new THREE.Color(SHADE_TINT),
              roughness: 0.18,
              metalness: 0,
              clearcoat: 1,
              clearcoatRoughness: 0.08,
              emissive: new THREE.Color(HC.shade),
              emissiveIntensity: 0,
              side: THREE.DoubleSide,
            });
            sm.envMap = cin.envMap;
            sm.envMapIntensity = 0.35;
            this.lampEmissive.push(sm);
            me.material = sm;
          } else {
            const sm = src.clone();
            sm.envMap = cin.envMap;
            // low: the shade's white lining must read dark until the bulb lights it
            sm.envMapIntensity = 0.1;
            sm.roughness = Math.max(sm.roughness, 0.35);
            me.material = sm;
          }
        });
        root.traverse((ob) => {
          const me = ob as THREE.Mesh;
          if (me.isMesh) {
            me.castShadow = false;
            me.receiveShadow = true;
          }
        });
        this.lampRoot.add(root);
      }
      G.add(this.lampRoot);
      this.props.set('lamp', this.lampRoot);
    }

    // ---------------- inkwell and pen
    if (this.want(opts, 'inkwell')) {
      const g = new THREE.Group();
      // thick dark bottle glass (ink shows through as black): opaque, glossy, reflections only
      const glass = new THREE.MeshPhysicalMaterial({ color: 0x14201b, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap: cin.envMap, envMapIntensity: 0.6 });
      const well = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.05, 0.06, 4, 0.008), glass);
      well.position.y = 0.025;
      well.castShadow = true;
      g.add(well);
      const ink = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), officeMat(cin, { color: 0x05070a, roughness: 0.1, env: 0.6 }));
      ink.position.y = 0.018;
      g.add(ink);
      const brass = brassMat(cin);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.016, 24), brass);
      cap.position.y = 0.058;
      cap.castShadow = true;
      g.add(cap);
      // a dip pen resting in a groove
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0025, 0.17, 10), officeMat(cin, { color: 0x1a0d08, roughness: 0.35, env: 0.3 }));
      pen.rotation.z = Math.PI / 2;
      pen.rotation.y = 0.3;
      pen.position.set(-0.02, 0.004, 0.06);
      pen.castShadow = true;
      g.add(pen);
      g.position.copy(O.slots.inkwell);
      G.add(g);
      this.props.set('inkwell', g);
      this.jolters.push({ obj: g, y: g.position.y, seed: 1 });
    }

    // ---------------- letter tray
    if (this.want(opts, 'tray')) {
      const g = new THREE.Group();
      const wm = officeMat(cin, { map: woodTex(0.9, 7), roughness: 0.5, env: 0.12 });
      const W = TRAY.w;
      const D = TRAY.d;
      const H = TRAY.h;
      const th = TRAY.wall;
      const base = new THREE.Mesh(new THREE.BoxGeometry(W, th, D), wm);
      base.position.y = th / 2;
      g.add(base);
      for (const [w, d, x, z] of [
        [W, th, 0, D / 2],
        [W, th, 0, -D / 2],
        [th, D, W / 2, 0],
        [th, D, -W / 2, 0],
      ] as const) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wm);
        s.position.set(x, H / 2, z);
        s.castShadow = s.receiveShadow = true;
        g.add(s);
      }
      base.receiveShadow = true;
      g.position.copy(O.slots.tray);
      g.rotation.y = TRAY_YAW;
      G.add(g);
      this.props.set('tray', g);
    }

    // ---------------- the pneumatic tube terminal
    if (this.want(opts, 'tube')) {
      const g = new THREE.Group();
      const brass = brassMat(cin);
      const dark = officeMat(cin, { color: 0x2a1c10, metalness: 0.6, roughness: 0.4, env: 0.3 });
      // foot
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.02, 40), brass);
      foot.position.y = 0.01;
      g.add(foot);
      // the receiving chamber (a lathe: base moulding, barrel, collar)
      const prof = [
        [0.0, 0.02],
        [0.06, 0.02],
        [0.062, 0.03],
        [0.052, 0.04],
        [0.05, 0.15],
        [0.058, 0.16],
        [0.058, 0.175],
        [0.045, 0.185],
        [0.04, 0.2],
        [0.0, 0.2],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), brass);
      g.add(body);
      // the spout: a short flared tube angled toward the blotter
      const spout = new THREE.Group();
      spout.position.set(0, 0.11, 0);
      const dir = this.mouthDir.clone();
      const yaw = Math.atan2(dir.x, dir.z);
      spout.rotation.y = yaw;
      g.add(spout);
      const sprof = [
        [0.033, 0.0],
        [0.033, 0.07],
        [0.042, 0.095],
        [0.046, 0.1],
        [0.04, 0.1],
        [0.036, 0.09],
        [0.028, 0.07],
        [0.028, 0.0],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      // (sweep 7: the spout tilts DOWN toward the blotter by SPOUT_TILT, like the mouth's dark disc, the flap and the
      // letters' exit; it was tilted up, its lip ring ~3 cm above the flap, which hung from the middle of the opening)
      const sp = new THREE.Mesh(new THREE.LatheGeometry(sprof, 40), brass);
      sp.rotation.x = Math.PI / 2 + SPOUT_TILT;
      spout.add(sp);
      const mouthC = new THREE.Vector3(0, -0.1 * Math.sin(SPOUT_TILT), 0.1 * Math.cos(SPOUT_TILT));
      const mouthInner = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), officeMat(cin, { color: 0x050302, roughness: 1, env: 0 }));
      mouthInner.position.copy(mouthC).multiplyScalar(0.97);
      mouthInner.rotation.x = SPOUT_TILT;
      spout.add(mouthInner);
      // the flap, hinged at the top of the mouth's lip
      this.flapPivot.position.set(0, mouthC.y + 0.046 * Math.cos(SPOUT_TILT), mouthC.z + 0.046 * Math.sin(SPOUT_TILT) + 0.001);
      this.flapPivot.rotation.x = SPOUT_TILT;
      spout.add(this.flapPivot);
      // a spun brass lid with a rolled rim (FLAP), on a hinge knuckle: a lug cast on the spout's lip carries the pin,
      // the lid's own tab curls round it
      const spun = spunBrassMat(cin);
      const flap = new THREE.Mesh(new THREE.LatheGeometry(flapProfile(), 72), spun);
      flap.rotation.x = Math.PI / 2;
      flap.position.set(0, -FLAP.r, 0.003);
      this.flapPivot.add(flap);
      const [kr, kl] = FLAP.knuckle;
      const tab = new THREE.Mesh(new THREE.BoxGeometry(kl * 0.55, kr * 1.6, FLAP.thick * 0.8), spun);
      tab.position.set(0, -kr * 0.6, 0.003);
      this.flapPivot.add(tab);
      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(kr, kr, kl * 0.5, 20), brass);
      knuckle.rotation.z = Math.PI / 2;
      knuckle.position.set(0, 0, 0.003);
      this.flapPivot.add(knuckle);
      // the lug's two outer knuckles and the pin's heads stay on the spout (they don't swing)
      const lug = new THREE.Group();
      lug.position.copy(this.flapPivot.position);
      lug.rotation.x = SPOUT_TILT;
      for (const sx of [-1, 1]) {
        const k = new THREE.Mesh(new THREE.CylinderGeometry(kr, kr, kl * 0.24, 20), brass);
        k.rotation.z = Math.PI / 2;
        k.position.set(sx * kl * 0.38, 0, 0.003);
        lug.add(k);
        const head = new THREE.Mesh(new THREE.SphereGeometry(kr * 0.55, 12, 8), brass);
        head.position.set(sx * kl * 0.51, 0, 0.003);
        lug.add(head);
        // the lug's web down onto the spout's flare
        const web = new THREE.Mesh(new THREE.BoxGeometry(kl * 0.22, kr * 2.2, kr * 1.4), brass);
        web.position.set(sx * kl * 0.38, -kr * 0.2, -0.0015);
        lug.add(web);
      }
      spout.add(lug);
      this.mouthLocal.set(Math.sin(yaw) * 0.1, 0.11 - 0.012, Math.cos(yaw) * 0.1);
      // the riser up to the ceiling, then a bend back to the wall
      const riser = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.19, 0),
        new THREE.Vector3(0, 0.6, 0),
        new THREE.Vector3(0.02, 1.05, -0.12),
        new THREE.Vector3(0.16, 1.35, -0.8),
        new THREE.Vector3(0.36, 1.5, OFFICE.wallZ - O.slots.tube.z + 0.06),
        new THREE.Vector3(0.36, OFFICE.ceilY + 0.1, OFFICE.wallZ - O.slots.tube.z + 0.06),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(riser, 120, 0.024, 24, false), brass);
      pipe.castShadow = true;
      g.add(pipe);
      // collars on the pipe
      for (const u of [0.08, 0.3, 0.55, 0.8]) {
        const p = riser.getPoint(u);
        const tng = riser.getTangent(u);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 32), brass);
        col.position.copy(p);
        col.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tng);
        g.add(col);
      }
      // a pressure gauge on the chamber
      const gauge = new THREE.Group();
      gauge.position.set(0.0, 0.15, 0.058);
      const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 32), brass);
      gb.rotation.x = Math.PI / 2;
      gauge.add(gb);
      const [gc, gx] = canvas(256, 256);
      gx.fillStyle = '#EFE6D2';
      gx.fillRect(0, 0, 256, 256);
      gx.strokeStyle = '#16120E';
      gx.lineWidth = 4;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.75 + i * 0.15);
        gx.beginPath();
        gx.moveTo(128 + Math.cos(a) * 95, 128 + Math.sin(a) * 95);
        gx.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
        gx.stroke();
      }
      gx.lineWidth = 6;
      gx.beginPath();
      gx.moveTo(128, 128);
      gx.lineTo(128 + Math.cos(Math.PI * 1.9) * 88, 128 + Math.sin(Math.PI * 1.9) * 88);
      gx.stroke();
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.018, 32), officeMat(cin, { map: texture(gc), roughness: 0.4, env: 0.2 }));
      face.position.z = 0.0065;
      gauge.add(face);
      g.add(gauge);
      // brass maker's plate
      const [pc, px] = canvas(512, 128);
      px.fillStyle = '#B08A48';
      px.fillRect(0, 0, 512, 128);
      inkText(px, WORDS.tubePlate, 256, 82, { font: font('display', 800, 54), color: '#2A1A0C', align: 'center', track: 6, uneven: 0.4 });
      const plateM = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.0175), officeMat(cin, { map: texture(pc), metalness: 0.8, roughness: 0.35, env: 0.5 }));
      // (sweep 7: 1.2 rad round from the spout, was 0.9: the flap's lip hid its first letters in v1 E's insert)
      const pa = yaw + PLATE_ROUND;
      plateM.position.set(Math.sin(pa) * 0.0515, 0.085, Math.cos(pa) * 0.0515);
      plateM.rotation.y = pa;
      g.add(plateM);
      void dark;
      g.traverse((ob) => {
        const me = ob as THREE.Mesh;
        if (me.isMesh) {
          me.castShadow = true;
          me.receiveShadow = true;
        }
      });
      g.position.copy(O.slots.tube);
      G.add(g);
      this.props.set('tube', g);
    }

    // ---------------- the pigeonholes: a sorting cabinet on the wall right of the door, stuffed with letters
    if (this.want(opts, 'pigeonholes')) {
      const g = new THREE.Group();
      const C = PIGEON;
      const wm = officeMat(cin, { map: woodTex(0.8, 9), roughness: 0.5, env: 0.1 });
      const W = C.cols * C.cell[0];
      const H = C.rows * C.cell[1];
      const D = C.depth;
      const th = 0.012;
      const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm);
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      };
      box(W + th * 2, H + th * 2, 0.01, 0, 0, -D / 2);
      for (let i = 0; i <= C.cols; i++) box(th, H + th * 2, D, -W / 2 + i * C.cell[0], 0, 0);
      for (let j = 0; j <= C.rows; j++) box(W + th * 2, th, D, 0, -H / 2 + j * C.cell[1], 0);
      // a cornice on top
      box(W + 0.08, 0.04, D + 0.04, 0, H / 2 + 0.03, 0.02);
      // letters in the cells: a few leaning envelopes each (instanced), every cell different
      const n = C.cols * C.rows * 3;
      const lg = new THREE.PlaneGeometry(0.12, 0.08);
      const [lc, lx] = canvas(256, 170);
      laidPaper(lx, 256, 170, { seed: 77, base: '#E2D5BA', laid: false });
      lx.fillStyle = '#7E1A10';
      lx.fillRect(200, 14, 34, 40);
      lx.fillStyle = 'rgba(30,26,38,0.55)';
      for (let k = 0; k < 3; k++) lx.fillRect(50, 80 + k * 22, 150 - k * 30, 5);
      const lm = officeMat(cin, { map: texture(lc, true), color: paperTone(), roughness: 0.85, side: THREE.DoubleSide, env: 0.04 });
      const inst = new THREE.InstancedMesh(lg, lm, n);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      let k = 0;
      for (let j = 0; j < C.rows; j++)
        for (let i = 0; i < C.cols; i++) {
          const count = Math.floor(hash(i * 7.1 + j * 3.3) * 3.99);
          for (let c = 0; c < 3; c++) {
            const on = c < count;
            const cx = -W / 2 + (i + 0.5) * C.cell[0];
            const cy = -H / 2 + j * C.cell[1] + th / 2;
            // standing on edge, leaning back against the cell, a little askew
            e.set(-0.25 - hash(k * 1.7) * 0.3, (hash(k * 2.3) - 0.5) * 0.3, (hash(k * 3.1) - 0.5) * 0.12);
            q.setFromEuler(e);
            const s = on ? 1 : 0.0001;
            m4.compose(new THREE.Vector3(cx + (hash(k * 4.1) - 0.5) * 0.02, cy + 0.04, -D / 2 + 0.05 + c * 0.03), q, new THREE.Vector3(s, s, s));
            inst.setMatrixAt(k++, m4);
          }
        }
      inst.castShadow = true;
      inst.receiveShadow = true;
      g.add(inst);
      g.position.set(C.x, C.y, OFFICE.wallZ + D / 2 + 0.01);
      G.add(g);
      this.props.set('pigeonholes', g);
    }

    // ---------------- dust motes in the lamp beam (lit only inside its cone)
    if (this.want(opts, 'dust') && (opts.dust ?? 700) > 0) {
      const box = new THREE.Box3(new THREE.Vector3(-0.15, 0.01, -0.3), new THREE.Vector3(0.7, 0.42, 0.34));
      this.motes = new Motes(cin.lensUniforms, opts.dust ?? 700, box);
      G.add(this.motes.points);
      this.props.set('dust', this.motes.points);
    }

    // ---------------- her cut-out (only its shadow is ever seen)
    G.add(this.dame.group);
  }

  /** world point and direction letters leave the tube mouth */
  tubeMouth(): { pos: THREE.Vector3; dir: THREE.Vector3 } {
    const pos = this.mouthLocal.clone().add(OFFICE.slots.tube);
    return { pos, dir: this.mouthDir.clone() };
  }
  lampPos(): THREE.Vector3 {
    this.lampRoot.updateMatrixWorld(true);
    return this.bulbLocal.clone().applyMatrix4(this.lampRoot.matrixWorld);
  }
  doorCentre(): THREE.Vector3 {
    const D = OFFICE.door;
    return new THREE.Vector3(D.x, (D.glassY0 + D.glassY1) / 2, OFFICE.wallZ);
  }

  set(s: OfficeState, sub?: SubFrame) {
    const t = s.t ?? sub?.t ?? 0;
    const O = OFFICE;
    const L = this.lights;
    const heat = clamp01(s.heat ?? 0);
    const warm = clamp01(Math.max(s.lampWarm ?? 0, heat * 0.8));
    const lamp = clamp01(s.lamp ?? 1);
    // shown props
    for (const [k, obj] of this.props) obj.visible = s.show?.[k] ?? true;

    // ---- the lamp: rock on its base, the key light from the bulb, jittered over a bulb-sized disc
    const rock = s.lampRock ?? 0;
    this.lampRoot.rotation.set(rock * 0.6, LAMP_YAW, rock);
    this.lampRoot.updateMatrixWorld(true);
    // the pull chain (its nodes live in the model's native, pre-scale space; the model is y-up after its root matrix)
    const ch = clamp01(s.chain ?? 0);
    for (const c of this.chainParts) c.o.position.copy(c.p);
    if (ch > 0) {
      for (const c of this.chainParts) {
        const p = c.o.parent;
        if (!p) continue;
        // world-down in the parent's frame
        const down = new THREE.Vector3(0, -1, 0).transformDirection(p.matrixWorld.clone().invert());
        c.o.position.addScaledVector(down, (ch * CHAIN_DROP) / this.lampScale);
      }
      this.lampRoot.updateMatrixWorld(true);
    }
    const bulb = this.bulbLocal.clone().applyMatrix4(this.lampRoot.matrixWorld);
    let jx = 0;
    let jz = 0;
    if (sub && sub.n > 1) {
      const r = Math.sqrt((sub.k + 0.5) / sub.n) * 0.035;
      const a = sub.k * GOLDEN + 1.3;
      jx = Math.cos(a) * r;
      jz = Math.sin(a) * r;
    }
    L.key.position.set(bulb.x + jx, bulb.y - 0.01, bulb.z + jz);
    // aim: down and forward, toward the blotter (follows the rock)
    const aim = new THREE.Vector3().subVectors(LAMP_AIM, bulb).applyAxisAngle(new THREE.Vector3(0, 0, 1), rock).add(bulb);
    this.keyTarget.position.copy(aim);
    const flick = 1 + KEY_BREATH.amount * (0.6 * Math.sin(t * KEY_BREATH.rate + 0.3) + 0.4 * Math.sin(t * KEY_BREATH.rate * 0.41 + 1.7));
    const lampCol = new THREE.Color(HC.lamp).lerp(new THREE.Color(HC.heat), warm * 0.85);
    L.key.color.copy(lampCol);
    L.key.intensity = lamp * KEY_POWER * flick * (1 - warm * 0.45);
    for (const m of this.lampEmissive) m.emissiveIntensity = lamp * (1 - warm * 0.5) * SHADE_GLOW;

    // ---- fill: warm bounce off the blotter and desk
    L.fill.intensity = (FILL.dark + FILL.lamp * lamp) * (s.fill ?? 1);
    L.rim.intensity = RIM.power * (RIM.dark + (1 - RIM.dark) * lamp) * (s.fill ?? 1);
    // the contact shadows fall away from the lamp while it is the key (with it low, the brightest shadow-casting light)
    if (lamp > 0.3) this.cin.grade.contactLight = L.key;
    L.bounce.intensity = lamp * BOUNCE_POWER * (s.fill ?? 1) * (1 - warm * 0.4);
    L.bounce.color.set(0xffb070).lerp(new THREE.Color(HC.heat), warm * 0.7);
    L.fill.color.set(FILL.sky).lerp(new THREE.Color(HC.heat), heat * 0.4);

    // ---- the door: breathing blue
    const doorAmt = s.door ?? 1;
    const breath = 1 + 0.16 * (s.doorBreath ?? 1) * Math.sin((t * Math.PI * 2) / 4.6) + 0.04 * (s.doorBreath ?? 1) * Math.sin(t * 1.7 + 1);
    const dg = doorAmt * breath;
    if (this.glassMat) this.glassMat.emissiveIntensity = 1.6 * dg;
    L.door.intensity = 2.2 * dg;
    L.doorFloor.intensity = 9 * dg;
    // door ajar (swings away from us on its left hinge)
    const ajar = clamp01(s.doorAjar ?? 0);
    const open = clamp01(s.doorOpen ?? 0);
    const sw = s.doorIn ? -open * LEAF_IN : Math.max(ajar * LEAF_AJAR, open * LEAF_OPEN);
    this.doorLeaf.rotation.y = sw;
    // swung in, it turns about its room-face corner (LEAF_IN_PIVOT); swung away, on its centre plane as before
    const sh = s.doorIn ? leafInShift(sw) : { x: 0, z: 0 };
    this.doorLeaf.position.set(this.leafHinge.x + sh.x, this.leafHinge.y, this.leafHinge.z + sh.z);
    const gap = Math.max(ajar, open);
    this.behind.visible = gap > 0.001;
    L.behind.intensity = gap * 6 * doorAmt;
    if (this.behindMat) this.behindMat.color.set(HC.cherenkov).multiplyScalar(2.2 * doorAmt * (s.behindGlow ?? 1));
    // gold letters catch the lamp a little
    if (this.letters) {
      const c = new THREE.Color(HC.gilt).multiplyScalar(0.55 + 0.35 * lamp);
      (this.letters as unknown as { color: THREE.Color }).color = c;
    }

    // ---- heat: the paper on the walls warms
    for (const m of this.wallMats) m.color.set(0xffffff).lerp(new THREE.Color(1.25, 0.8, 0.55), heat * 0.6);

    // ---- dust (lit by the key's cone)
    if (this.motes) {
      const u = this.motes.u;
      u.uTime.value = t;
      u.uAmt.value = (s.dust ?? 1) * lamp * (1 - warm * 0.3);
      (u.uLampPos.value as THREE.Vector3).copy(bulb);
      (u.uLampDir.value as THREE.Vector3).subVectors(aim, bulb).normalize();
      (u.uColor.value as THREE.Color).copy(new THREE.Color(HC.lampHot).lerp(new THREE.Color(HC.heat), warm * 0.7));
    }

    // ---- the limelight and her shadow
    const lime = clamp01(s.limelight ?? 0);
    L.lime.intensity = lime * LIME_POWER;
    if (sub && sub.n > 1) {
      const r = Math.sqrt((sub.k + 0.5) / sub.n) * 0.08;
      const a = sub.k * GOLDEN;
      L.lime.position.set(LIME_POS.x + Math.cos(a) * r, LIME_POS.y + Math.sin(a) * r, LIME_POS.z);
    }
    const dm = s.dame ?? {};
    const size = dm.size ?? 1.75;
    const pose = typeof dm.pose === 'string' ? DAME_POSES[dm.pose] : (dm.pose ?? DAME_POSES.idle);
    // the cut-out stands just in front of the wall; the shadow lands where the limelight throws it
    const dx = dm.x ?? O.door.x - 0.7;
    this.dame.group.visible = lime > 0.001;
    this.dame.group.position.set(dx, dm.y ?? O.floorY + 0.05, O.wallZ + 0.35);
    this.dame.group.scale.setScalar(size);
    this.dame.set(pose, dm.time ?? t);
    this.limeTarget.position.set(dx + 0.25, (dm.y ?? O.floorY) + size * 0.62, O.wallZ);

    // ---- the tube flap
    this.flapPivot.rotation.x = SPOUT_TILT - clamp01(s.flap ?? 0) * 1.5;

    // ---- desk jolt: loose props hop
    const jolt = s.jolt ?? 0;
    for (const j of this.jolters) j.obj.position.y = j.y + jolt * 0.006 * (0.6 + hash(j.seed) * 0.8);
    void hash2;
    void laidPaper;
  }
}
