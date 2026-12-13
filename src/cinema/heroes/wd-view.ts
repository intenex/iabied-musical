import * as THREE from 'three';
import { Estate, ESTATE, FRONT_FLOOD_END, FRONT_NEAR_END, AERIAL_PRINT, AERIAL_U, AERIAL_FAR_GLSL } from './wd-estate.ts';
import type { Cinema } from '../cinema.ts';
import { WD } from '../songs/world/palette.ts';
import { DOOR, FORECOURT, ROAD_MAIN, ROAD_NEAR, ROAD_W, Lane } from './wd-gait.ts';
import { RoadFolk } from './wd-folk.ts';
import { A_V1 } from '../songs/world/copy.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import {
  PIGMENT,
  PRINT_GLSL,
  PRINT_VERT,
  paperTexture,
  disp,
  fillMaterial,
  keyMaterial,
  keyLine,
  printShape,
  outline,
  curl,
  cloudBand,
  steamPuff,
  circle,
  ellipse,
  rect,
  rng,
  setAlpha,
  setPass,
  setHeat,
  setOver,
  hexRGB,
  PRINT_SHARED,
  setSheet,
  setStroke,
  type BarenStroke,
  type PrintMaterial,
  type FillOpts,
} from './wd-print.ts';

/**
 * THE VIEW (No. 12; builder A owns it, every builder returns to it): the 3D
 * world of the film's one shot, the book's first image of Ch. 9: birds on a
 * wire, a field, a factory on the horizon, the hills and the sea, the sun
 * climbing. Rendered through the woodblock look (wd-print.ts). The film is a
 * series of prints of exactly this view; each print is a STATE of it.
 * Storyboard: docs/storyboard-12.md › The idea, Recurring devices 1.
 *
 * ─── API (published; it may only grow) ────────────────────────────────────
 *
 *   const view = new View();                 // build once in setup(); ctx.group.add(view.group)
 *   view.update(viewState(3, { heat: 0.8 }), sub.t);   // every sub-frame: a pure function of (params, t)
 *   viewCam(ctx.cin);                        // THE LOCKED CAMERA (both aspects): the exact framing of every print
 *   printGrade(ctx.cin)                      // (from wd-print.ts) the clean grade the colours are made for
 *   frame(ctx.cin, { view: 3 })              // (from wd-print.ts, in hud()) the print's margin, cartouche, seal
 *
 * viewState(view, over?) → ViewParams: the canonical state of print `view` (1–7; fractional values blend
 * between neighbouring prints), with `over` applied on top. The params (all optional in `over`):
 *   view      1..7    which print (drives the cartouche number, and the defaults below)
 *   sun       0..1    the sun's climb (0 = on the hill line, 1 = high)
 *   sunDim    0..1    the swarm over the sun (View 5): dots of orbiting panels cover and dim it
 *   field     0..1    how much of the farmland is still farmed (View 1 = 0.85; parcels nearest the factory go first)
 *   glass     0..1    solar glass over the parcels (View 4)
 *   factory   0..2    the factory's size (1 = View 1's; 2 = twice the halls)
 *   reactor   0..1    a reactor dome beside the factory (v2's "inelegance")
 *   fusion    0..1    fusion plants on the hills (v3's end)
 *   machines  0..1    machines tiling the hills (View 3)
 *   estate    (front) the sheds on the plain (wd-estate): none in View 1, the plain in View 2, up to the wire from View 3
 *   androids  0..1    the android column on the road to the works' door (> 0: it walks; wd-folk COLUMN)
 *   humans    0..1    > 0: the people on the road (wd-folk PEOPLE: their schedule is their own, the last has gone by ch2)
 *   heat      0..1    the sky and sea bleaching toward white and ochre; printed heat shimmer (Views 3–4)
 *   steam     0..1    Hokusai steam curls rising off the sea (View 4/6)
 *   birds     0..5    birds on the wire (fractional = the last one fading in)
 *   singing   0..1    the birds singing (beaks open, tiny printed notes)
 *   flyOff    0..1    the birds leaving the wire, one by one
 *   land      0..1    the birds past the first two swooping in to their perches (1 = perched; v1's arrival)
 *   windowGlow 0..1   one factory window (ANCHOR.window) lit from inside in machine blue (v2's way in)
 *   clumsy    0..1    the factory's and reactor's keylines cut heavy and shaky (v2: "sees inelegance")
 *   smoke     0..1    chimney smoke
 *   ink       0..1    black ink over the whole sheet (View 7): fills go to ink, keylines to a faint grey
 *   inkBirds  0..1    how much of that black the birds take (default = ink; 0 = a bird printed in colour over the black)
 *   wind      0..1    cloud drift and grass sway
 *   clouds    0..1    optional, default 1: the banded clouds (0 = none, for a clear night sky; between, the bands thin)
 *
 * Intro passes (the print being printed): view.passes({ key, sky, sun, hills, sea, field, road, factory,
 * clouds, birds, poles, androids }) each 0..1 (0 = that block not printed yet, 1 = printed), with optional
 * `wet` (0..1, fresh pigment) per call: view.passes({ field: 0.4 }, { field: 1 }). Unset blocks stay printed.
 * Call it after update() in the same sub-frame (update resets nothing; passes persist until set again).
 * A third argument, a BarenStroke (wd-print), rubs the passes in progress on along one baren stroke (the intro);
 * without it they follow the zigzag rows (br's sheets, the outro's swallow).
 *
 * Anchors (world points, fixed: use them for HUD callouts and look-at targets, never the live camera):
 *   ANCHOR.wire, .birds, .pole, .farPole, .factory, .chimney, .road, .field, .sea, .hills, .horizon, .sun
 *   view.birdHead(i) / view.birdFeet(i)    a bird's head / perch point (world), after update()
 *   view.sunCenter()                       the sun's centre (world), after update()
 *
 * Cameras:
 *   viewCam(cin, o?)          the locked view; o.push (0..1, a slow dolly toward the birds), o.drift (0..1, a
 *                             near-imperceptible breathing), o.t (time for the drift), o.fit (the sheet's scale
 *                             when it lies on the bench: frame(cin, { sheet: { scale } })). Returns the pose.
 *   viewPose(cin)             { pos, target, fov } of the locked view for this aspect (to build your own moves)
 *   shotOn(cin, at, k, o?)    from the locked view (k = 0) to a close framing of an anchor (k = 1):
 *                             at = 'birds' | 'sun' | 'factory' | 'road' | 'field' | 'sea' | 'hills'
 *   viewCamPose(cin, {push}) / closePose(cin, at) / blendPose(a, b, k) / shoot(cin, pose, o?)
 *                             the same poses without shooting, so you can blend any two and shoot the result
 *   arcPose(a, b, k)          blend two poses along an arc (even turn rate): use it whenever one target is far
 *
 * Everything is a pure function of (params, t): no state carries between frames.
 */

// ───────────────────────────────────────────────────────────── the world's layout

/** the eye: standing on a low bank, looking up a little at the wire against the sky */
const EYE = new THREE.Vector3(0, 2.4, 14);
/** the ground's far edge and the sky's plane */
const SKY_Z = -270;
const HORIZON_Y = EYE.y; // eye level
/** the near pole (left), the far pole (right) */
const POLE_A = new THREE.Vector3(-2.05, 0, 9.0);
const POLE_B = new THREE.Vector3(8.6, 0, 2.2);
const POLE_A_H = 4.55;
const POLE_B_H = 5.4;
/** the line of smaller poles along the road, receding to the factory */
const ROW_POLES = [-4, -20, -36];
/** the factory complex: the road's end */
const FACTORY = new THREE.Vector3(7.5, 0, -74);
/** the shore: the sea fills the right side beyond this line (x > SHORE.x + SHORE.k * (z - SHORE.z)) */
const SHORE = { x: 15, z: -36, k: -0.3 };
/** the first hall's height, and the x (in the hall) of the window that glows (window index 3) */
const HALL0_H = 3.2;
/** how far the roof faces, windows and sills stand off a hall's wall (sweep 8: at 0.01 they z-fought in the far views, the windows
 *  printing a moire of stripes: the depth buffer can't tell them apart at this distance) */
const HALL_Z = { roof: 0.03, win: 0.05, sill: 0.06 };
/** the window v2 pushes into: the first hall's second window, left of the road's end (the third had the walking
 * figures right under it) */
const WINDOW_I_X = 0.7 + 1 * 1.1;
/** our reactor, clumsy (v2 E, `clumsy` > 0; sweep 7): the factory's key lines thicken (`wide`) and shake (`wobble`;
 *  1.6 and 0.5 before, which read as a glitch), and the dome shows how it was built: patch `plates` (x, y, w, h in
 *  the dome's units: it is 10 wide, its wall 4 high, its crown 8) in three mismatched stone inks, riveted along their
 *  edges (`rivet` radius, `rivetStep` spacing); a bundle of `pipes` ([y, radius]) out of the wall at x `pipeFrom`
 *  (each through a bolted wall flange inside the dome's outline: `flange` w, and its half-height in pipe radii),
 *  along the wall to `pipeTo` (the next pipe up turns `pipeStep` further right), then down the dome's face into the
 *  ground through a floor flange (the legs stay on the dome, clear of the shore, ITS SKETCH and the 9:16 frame's
 *  edge); and a `scaffold` up its right flank (poles' x, ledgers' y, its top and lean) */
export const CLUMSY = {
  wide: 0.7,
  wobble: 0.14,
  plates: [[-3.0, 1.8, 2.6, 2.2], [-0.9, 2.0, 2.8, 2.4], [1.6, 1.2, 2.2, 1.8], [2.9, 2.5, 1.8, 1.6], [-2.0, 5.0, 2.4, 1.6], [0.6, 5.8, 2.6, 1.7], [2.6, 4.7, 1.8, 1.4], [-0.3, 0.6, 1.6, 1.0], [-3.6, 3.7, 1.2, 1.1]] as [number, number, number, number][],
  /** the plates' tilt (radians, random within ±tilt/2) */
  tilt: 0.3,
  plateInk: ['#B9AE9A', '#D4CAB7', '#A69D8B'],
  plateLine: 0.07,
  rivet: 0.05,
  rivetStep: 0.36,
  pipes: [[3.5, 0.2], [3.95, 0.15], [4.32, 0.12]] as [number, number][],
  pipeFrom: -4.3,
  pipeTo: 3.2,
  pipeStep: 0.38,
  flange: { w: 0.2, k: 1.8, ink: '#5E686A' },
  scaffold: { poles: [4.35, 5.1, 5.85], ledgers: [1.6, 3.3, 5.0], top: 6.2, lean: 0.03 },
};
/** the lit window, close (sweep 7: the push in v2 A landed on a plain blue rectangle in a blank wall): the halls' walls
 *  are clapboard, a finer block over the wall's fill that fades to tone at a distance (`boards`: rows per unit, line
 *  width, amount); every window has a stone sill and lintel (`sill`, `lintel`: w, h); the lit window shows glazing bars
 *  (`bars`: cols x rows panes, line width), a room of machine racks behind them (`racks`: count, the lights' rows and
 *  size) and spills machine blue on the wall round it, most below (`spill`: rx, ry, its centre's drop, strength) */
export const HALL_WINDOW = {
  boards: { rows: 5.2, width: 0.08, amt: 0.26, ink: '#6E6455' },
  sill: { w: 0.62, h: 0.07 },
  lintel: { w: 0.55, h: 0.05 },
  bars: { cols: 2, rows: 3, width: 0.028 },
  racks: { n: 3, w: 0.1, lights: 7, led: 0.016 },
  spill: { rx: 0.9, ry: 0.95, drop: 0.38, amt: 0.3 },
};
/** the works' door in the first hall (DOOR in wd-gait: where it is and how big; sweep 8: the road used to end at a blank wall
 *  and the figures walked into it): `jamb` the stone frame's width, `lintel` its height; `leaf` the big sliding door run back
 *  along its rail to the right (planks per width, the brace's line); `fog` the print's darkness inside (sheets of ink a walker
 *  passes behind, `n` of them from `from` past the door, each `amt` opaque, so a figure darkens to nothing as it goes in);
 *  `racks` the machines lit along both walls just inside; `spill` their blue on the floor and the stones outside; `board` the works'
 *  "days since" board (words: copy.ts A_V1.board) */
export const WORKS_DOOR = {
  jamb: 0.11,
  lintel: 0.15,
  /** `lift`: the leaf hangs from its rail this far off the ground (sweep 9: its foot's key line lay in the forecourt and z-fought, dashes crawling along it in the push) */
  leaf: { planks: 7, ink: '#6B6256', ink2: '#837A6C', rail: 0.05, lift: 0.045 },
  fog: { n: 5, amt: 0.55, from: 1.05, ink: '#04060D' },
  room: { ink: '#05070F' },
  racks: { n: 2, from: 0.12, w: 0.42, gap: 0.08, h: 1.45, rows: 6, led: 0.03 },
  spill: { rx: 1.5, rz: 1.8, at: 0.3, amt: 0.22 },
  /** the safety board: where on the wall (world), its size, canvas px per world unit, its colours */
  board: { x: 9.0, y: 2.62, w: 1.72, h: 0.8, ppu: 260, enamel: '#EFE8D6', ink: '#23211C' },
};
/** the door shot's foreground (v1 DOOR_SHOT): grass close to its camera, framing the lower corners as the view's foreground tufts
 *  do: where the camera stands, its heading on the ground, then for each aspect how far off it stands and [across, height] per tuft */
export const DOOR_GRASS = {
  from: [-8, -46] as [number, number],
  sets: [
    { dir: [0.613, -0.79] as [number, number], d: 10, tufts: [[-3.05, 0.95], [-2.65, 0.72], [-2.2, 0.86], [-1.75, 0.6], [-1.35, 0.46], [1.35, 0.46], [1.75, 0.62], [2.2, 0.8], [2.6, 0.7], [3.0, 0.98]] as [number, number][] },
    { dir: [0.56, -0.83] as [number, number], d: 6, tufts: [[-1.0, 0.62], [-0.76, 0.46], [-0.5, 0.36], [-0.26, 0.28], [0.02, 0.26], [0.28, 0.3], [0.52, 0.38], [0.76, 0.5], [1.0, 0.66]] as [number, number][] },
  ],
};
/** birds and androids built (the params scale how many show) */
export const BIRDS = 5;
/** the swallows are drawn larger than life, as a print's foreground subject is */
const BIRD_SCALE = 1.45;
/** which wire the birds sit on (0 the top pin, 1 the upper bracket, 2 the lower bracket) */
const BIRD_WIRE = 2;
/** the brackets: [height below the pole top, arm length] (the pin on top carries wire 0) */
const ARMS = [
  [0.5, 0.8],
  [1.25, 0.62],
] as const;
/** the poles' scale (the far pole is a little stouter, so it reads at its distance) */
const POLE_S = [1, 1.25];
/** the insulators of pole A and pole B (world), wire by wire: computed once, the same for every View */
const INSULATORS: THREE.Vector3[][] = [
  [POLE_A, POLE_A_H, POLE_S[0], 1],
  [POLE_B, POLE_B_H, POLE_S[1], -1],
].map(([P, H, s, dir]) => {
  const p = P as THREE.Vector3;
  const h = H as number;
  const k = s as number;
  const d = dir as number;
  const ins = [new THREE.Vector3(p.x, h + 0.16 * k, p.z)];
  for (const [dy, aw] of ARMS) ins.push(new THREE.Vector3(p.x + d * (aw * k - 0.14), h - dy + 0.2 * k, p.z));
  return ins;
});
/** the wires' catenaries (world points), wire 0..2 */
const WIRE_N = 80;
const WIRES: THREE.Vector3[][] = [0, 1, 2].map((i) => {
  const a = INSULATORS[0][i];
  const b = INSULATORS[1][i];
  const sag = 0.85 + i * 0.07;
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= WIRE_N; k++) {
    const u = k / WIRE_N;
    const q = a.clone().lerp(b, u);
    q.y -= sag * 4 * u * (1 - u) * (1 + 0.15 * (u - 0.5));
    pts.push(q);
  }
  return pts;
});
/** a point on wire w at u (0..1) */
export function wirePoint(w: number, u: number) {
  const pts = WIRES[Math.min(2, Math.max(0, w))];
  const f = Math.min(1, Math.max(0, u)) * WIRE_N;
  const i = Math.floor(f);
  return pts[i].clone().lerp(pts[Math.min(WIRE_N, i + 1)], f - i);
}
/** where each swallow perches (u along the bird wire) and which way it faces (+1 right) */
const BIRD_U = [0.33, 0.385, 0.44, 0.5, 0.555];
const BIRD_FACE = [1, -1, 1, 1, -1];

export const ANCHOR = {
  wire: wirePoint(BIRD_WIRE, 0.44),
  /** the middle of the swallows on the wire (about a bird's height above the wire) */
  birds: wirePoint(BIRD_WIRE, 0.44).add(new THREE.Vector3(0, 0.18, 0)),
  pole: new THREE.Vector3(POLE_A.x, 4.6, POLE_A.z),
  farPole: new THREE.Vector3(POLE_B.x, 6.4, POLE_B.z),
  factory: new THREE.Vector3(FACTORY.x, 4, FACTORY.z),
  chimney: new THREE.Vector3(FACTORY.x + 3.2, 11, FACTORY.z - 2),
  road: new THREE.Vector3(3.6, 0, -18),
  field: new THREE.Vector3(-6, 0, -12),
  sea: new THREE.Vector3(50, 0, -160),
  hills: new THREE.Vector3(-50, 12, -200),
  horizon: new THREE.Vector3(0, HORIZON_Y, SKY_Z),
  sun: new THREE.Vector3(-42, 46, SKY_Z + 10),
  /** the centre of one window of the first factory hall, facing the camera (v2 pushes into it) */
  window: new THREE.Vector3(FACTORY.x - 4 + WINDOW_I_X, HALL0_H * 0.55, FACTORY.z + 0.07),
  /** the reactor dome's centre */
  reactor: new THREE.Vector3(FACTORY.x + 16, 5.6, FACTORY.z - 6),
};

// ───────────────────────────────────────────────────────────── params

export interface ViewParams {
  view: number;
  sun: number;
  sunDim: number;
  field: number;
  glass: number;
  factory: number;
  reactor: number;
  fusion: number;
  machines: number;
  androids: number;
  humans: number;
  heat: number;
  steam: number;
  birds: number;
  singing: number;
  flyOff: number;
  land: number;
  windowGlow: number;
  clumsy: number;
  smoke: number;
  ink: number;
  inkBirds: number;
  wind: number;
  /** optional, default 1 (not in VIEW_STATES): the banded clouds; 0 hides them, between thins the bands */
  clouds?: number;
  /** 0 hides the boats for one shot (a sail lining up behind a roof) */
  boats?: number;
  /** the walkers' shadows' direction on the ground, for a shot from elsewhere than the locked view (wd-folk SHADOW.dir) */
  shadowDir?: [number, number];
  /** which of `DOOR_GRASS`'s foregrounds shows (1 = 16:9, 2 = 9:16; default none): the door shot's */
  doorGrass?: number;
  /** THE ESTATE (wd-estate): how far it has grown (`GEN`); viewState fills it from the view: none in View 1, the plain in View 2, up to the wire from View 3 */
  estate?: number;
  /** 0..1 machine light in the newest sheds, while it grows */
  estateLit?: number;
  /** 0..1 the valley printed for a view from above (wd-estate AERIAL_PRINT): furrows, heavier dikes, the far bokashi */
  aerial?: number;
  /** 0..1 the sky's lower ramps wiped by hand (SKY_LOW; the door shot's) */
  skyWipe?: number;
  /** 0..1 the push into the works printed close (PUSH_PRINT: the hills wiped and keyed, one more cloud bar); default 0 */
  pushPrint?: number;
  /** 0..1 the ink of PUSH_PRINT's cloud bar (default: pushPrint); v2 takes it out before the print's glow */
  pushBar?: number;
}

/** the canonical state of each print (docs/storyboard-12.md › The idea). 4–6 are the bridge's triptych in lyric order (the three routes to black, not one sequence) */
export const VIEW_STATES: Record<number, ViewParams> = {
  1: { view: 1, sun: 0.35, sunDim: 0, field: 0.86, glass: 0, factory: 1, reactor: 0, fusion: 0, machines: 0, androids: 0.6, humans: 1, heat: 0, steam: 0, birds: 4, singing: 1, flyOff: 0, land: 1, windowGlow: 0, clumsy: 0, smoke: 0.7, ink: 0, inkBirds: 0, wind: 0.5 },
  2: { view: 2, sun: 0.55, sunDim: 0, field: 0.5, glass: 0, factory: 1.7, reactor: 1, fusion: 0, machines: 0.15, androids: 1, humans: 0.5, heat: 0.1, steam: 0, birds: 4, singing: 1, flyOff: 0, land: 1, windowGlow: 0, clumsy: 0, smoke: 1, ink: 0, inkBirds: 0, wind: 0.5 },
  3: { view: 3, sun: 0.7, sunDim: 0, field: 0.3, glass: 0, factory: 2, reactor: 1, fusion: 1, machines: 0.8, androids: 1, humans: 0, heat: 0.55, steam: 0, birds: 4, singing: 1, flyOff: 0, land: 1, windowGlow: 0, clumsy: 0, smoke: 1, ink: 0, inkBirds: 0, wind: 0.3 },
  4: { view: 4, sun: 0.8, sunDim: 0.3, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0, humans: 0, heat: 1, steam: 1, birds: 0, singing: 0, flyOff: 1, land: 1, windowGlow: 0, clumsy: 0, smoke: 1, ink: 0, inkBirds: 0, wind: 0.2 },  // the heat route: the sea boiled off, the birds gone
  5: { view: 5, sun: 0.8, sunDim: 0, field: 0.05, glass: 0.9, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0.6, humans: 0, heat: 0.85, steam: 0.6, birds: 3, singing: 0.6, flyOff: 0, land: 1, windowGlow: 0, clumsy: 0, smoke: 1, ink: 0, inkBirds: 0, wind: 0.2 },  // the field under glass
  6: { view: 6, sun: 0.82, sunDim: 0.85, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0.3, humans: 0, heat: 0.9, steam: 0.8, birds: 0, singing: 0, flyOff: 1, land: 1, windowGlow: 0, clumsy: 0, smoke: 1, ink: 0, inkBirds: 0, wind: 0.2 },  // the sun behind the swarm
  7: { view: 7, sun: 0.8, sunDim: 1, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0, humans: 0, heat: 1, steam: 0, birds: 0, singing: 0, flyOff: 0, land: 1, windowGlow: 0, clumsy: 0, smoke: 0, ink: 1, inkBirds: 1, wind: 0 },
};

/** the state of print `view` (1–7, fractional blends), with `over` on top */
export function viewState(view: number, over: Partial<ViewParams> = {}): ViewParams {
  const v = Math.min(7, Math.max(1, view));
  const a = VIEW_STATES[Math.floor(v)];
  const b = VIEW_STATES[Math.min(7, Math.floor(v) + 1)];
  const u = v - Math.floor(v);
  const out = {} as ViewParams;
  for (const k of Object.keys(a) as (keyof ViewParams)[]) (out as unknown as Record<string, number>)[k] = (a[k] as number) + ((b[k] as number) - (a[k] as number)) * u;
  out.view = v;
  out.estate = v < 2 ? 0 : v < 3 ? FRONT_FLOOD_END : FRONT_NEAR_END;
  return { ...out, ...over };
}

// ───────────────────────────────────────────────────────────── cameras

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/** the locked view's pose for this aspect */
export function viewPose(cin: Cinema): Pose {
  if (cin.portrait) {
    return { pos: EYE.clone().add(new THREE.Vector3(0.9, 0.2, 0)), target: new THREE.Vector3(1.6, 3.55, 0), fov: 62 };
  }
  return { pos: EYE.clone(), target: new THREE.Vector3(0.9, 3.15, 0), fov: 37 };
}

const ss = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** THE LOCKED CAMERA: the exact framing of every print (o.push: a slow dolly toward the birds) */
export function viewCam(cin: Cinema, o: { push?: number; drift?: number; t?: number; aperture?: number; fit?: number } = {}) {
  const p = viewPose(cin);
  // fit: the same composition scaled into a sheet of this scale lying on the bench (frame's o.sheet)
  if (o.fit && o.fit < 0.9995) p.fov = (2 * Math.atan(Math.tan((p.fov * Math.PI) / 360) / o.fit) * 180) / Math.PI;
  setSheet(o.fit ?? 1);
  const push = o.push ?? 0;
  const dir = ANCHOR.birds.clone().sub(p.pos);
  const pos = p.pos.clone().addScaledVector(dir, push * 0.38);
  const target = p.target.clone().lerp(ANCHOR.birds, push * 0.25);
  if (o.drift && o.t !== undefined) {
    const t = o.t;
    pos.x += Math.sin(t * 0.21) * 0.025 * o.drift;
    pos.y += Math.sin(t * 0.17 + 1.3) * 0.015 * o.drift;
  }
  cin.shot(pos, target, { fov: p.fov, aperture: o.aperture ?? 0, focus: pos.distanceTo(ANCHOR.birds) });
  return { pos, target, fov: p.fov };
}

/** close framings of the anchors, for both aspects */
const CLOSE: Record<string, { at: THREE.Vector3; from: THREE.Vector3; fov: number; pfov: number }> = {
  birds: { at: ANCHOR.birds.clone().add(new THREE.Vector3(0.05, -0.04, 0)), from: ANCHOR.birds.clone().add(new THREE.Vector3(-0.55, 0.1, 3.3)), fov: 32, pfov: 50 },
  sun: { at: ANCHOR.sun, from: EYE.clone(), fov: 16, pfov: 26 },
  factory: { at: ANCHOR.factory.clone().add(new THREE.Vector3(0.5, 2, 0)), from: new THREE.Vector3(4.2, 2.6, 2), fov: 22, pfov: 36 },
  road: { at: ANCHOR.road, from: new THREE.Vector3(2.4, 2.2, 4), fov: 30, pfov: 48 },
  field: { at: ANCHOR.field, from: new THREE.Vector3(-2.5, 3.2, 6), fov: 34, pfov: 52 },
  sea: { at: ANCHOR.sea, from: EYE.clone().add(new THREE.Vector3(1, 0.5, 0)), fov: 14, pfov: 22 },
  hills: { at: ANCHOR.hills, from: EYE.clone(), fov: 16, pfov: 26 },
};

/** the locked view's pose with a push (pure: nothing is shot) */
export function viewCamPose(cin: Cinema, o: { push?: number } = {}): Pose {
  const p = viewPose(cin);
  const push = o.push ?? 0;
  const dir = ANCHOR.birds.clone().sub(p.pos);
  return { pos: p.pos.clone().addScaledVector(dir, push * 0.38), target: p.target.clone().lerp(ANCHOR.birds, push * 0.25), fov: p.fov };
}

/** the close framing of an anchor (pure) */
export function closePose(cin: Cinema, at: keyof typeof CLOSE): Pose {
  const c = CLOSE[at];
  return { pos: c.from.clone(), target: c.at.clone(), fov: cin.portrait ? c.pfov : c.fov };
}

/** blend two poses (k 0..1; ease it yourself): position, target and fov */
export function blendPose(a: Pose, b: Pose, k: number): Pose {
  return { pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), fov: a.fov + (b.fov - a.fov) * k };
}

/**
 * Blend two poses along an arc (k 0..1; ease it yourself): the position lerps, the look direction turns at an
 * even rate (a slerp), the look distance and the zoom blend geometrically. Use it for any move between a near
 * target and a far one (the birds → the sun): blendPose's target lerp swings the view round almost all at once
 * at the start of such a move (a whip), because the far target dominates the lerp.
 */
export function arcPose(a: Pose, b: Pose, k: number): Pose {
  const pos = a.pos.clone().lerp(b.pos, k);
  const da = a.target.clone().sub(a.pos);
  const db = b.target.clone().sub(b.pos);
  const la = Math.max(1e-4, da.length());
  const lb = Math.max(1e-4, db.length());
  da.divideScalar(la);
  db.divideScalar(lb);
  const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(da, db), k);
  const dir = da.applyQuaternion(turn);
  const len = la * Math.pow(lb / la, k);
  const ta = Math.tan((a.fov * Math.PI) / 360);
  const tb = Math.tan((b.fov * Math.PI) / 360);
  const fov = (2 * Math.atan(ta * Math.pow(tb / ta, k)) * 180) / Math.PI;
  return { pos, target: pos.clone().addScaledVector(dir, len), fov };
}

/** shoot a pose (sets the shared sheet scale back to 1; focus on the target unless given) */
export function shoot(cin: Cinema, p: Pose, o: { aperture?: number; focus?: number; roll?: number } = {}) {
  setSheet(1);
  cin.shot(p.pos, p.target, { fov: p.fov, aperture: o.aperture ?? 0, focus: o.focus ?? p.pos.distanceTo(p.target), roll: o.roll });
}

/** from the locked view (k = 0) to a close framing of an anchor (k = 1), eased by the caller */
export function shotOn(cin: Cinema, at: keyof typeof CLOSE, k: number, o: { aperture?: number; focus?: number } = {}) {
  const p = viewPose(cin);
  setSheet(1);
  const c = CLOSE[at];
  const pos = p.pos.clone().lerp(c.from, k);
  const target = p.target.clone().lerp(c.at, k);
  const fov = p.fov + ((cin.portrait ? c.pfov : c.fov) - p.fov) * k;
  cin.shot(pos, target, { fov, aperture: o.aperture ?? 0, focus: o.focus ?? pos.distanceTo(c.at) });
  return { pos, target, fov };
}

// ───────────────────────────────────────────────────────────── custom print shaders (sky, ground, hills, sun)

const COMMON_UNIFORMS = () => ({
  uPaperTex: { value: paperTexture() },
  uSheet: PRINT_SHARED.uSheet,
  uStroke: PRINT_SHARED.uStroke,
  uStrokeP: PRINT_SHARED.uStrokeP,
  uSlip: { value: new THREE.Vector2(0, 0) },
  uPass: { value: 1 },
  uWet: { value: 0 },
  uKeyPass: { value: 1 },
  uHeat: { value: 0 },
  uInkOver: { value: 0 },
  uTime: { value: 0 },
  uPaperCol: { value: disp(WD.washi) },
});

/** the foreground grass on a print-on pass (the triptych's sheets, 201-206): true = rubbed on where the baren has been,
 *  with the field's block; false = each blade grows from its root from the pass's first frame (stubs before the baren) */
const GRASS_RUB = true;
/** the chimney smoke's tail: the share of each band's length over which it thins to a rounded wisp (0 = the old flat end) */
const SMOKE_TAIL = 0.42;

/**
 * THE STEAM'S PUFFS (sweep 10, round 6). The steam off the sea was fifty copies of one disc with one spiral in it.
 * Now each puff is one of a few scalloped cuts (`cuts`: its lobes, how flat it is, its curl's size, turns and
 * offset), mirrored on some, and its outline is a broken key line (`voids`) while the curl inside stays whole. The
 * rise, the growing and the thinning away are as they were. `?wdwave=0` shows the discs (the flag it shares with the
 * wave, `sections/br-steam.ts` > WAVE_PRINT).
 */
export const STEAM_PUFFS = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdwave') === '0'),
  voids: 0.45,
  cuts: [
    { lobes: 6, ry: 0.92, curl: 0.5, turns: 1.15, off: 0.12 },
    { lobes: 5, ry: 0.8, curl: 0.42, turns: 0.95, off: 0.2 },
    { lobes: 7, ry: 1.0, curl: 0.56, turns: 1.3, off: 0.05 },
    { lobes: 4, ry: 0.74, curl: 0.36, turns: 1.05, off: 0.24 },
    { lobes: 6, ry: 0.86, curl: 0.46, turns: 0.85, off: 0.16 },
  ],
};

/**
 * BOKASHI THAT LOOKS HAND-WIPED (sweep 10, round 3). The sky's Prussian band and the sea's deep far edge were smooth
 * ramps: an airbrush, not a wiped block. A printer wets the block with a cloth and brushes the pigment along the
 * band, so the gradation shows the brush: fine streaks ALONG the wipe (thin across it, long along it; most where
 * the pigment thins), a fade front that wanders (the wet line is never straight), and soft bands, one per stroke.
 * `wdWipe(t, s, seed)` turns a ramp's coordinate t (0..1 across the fade) into the wiped one; s runs along the wipe
 * in the same units. It is a function of the block's own place in the picture (world units), so it moves with the
 * picture and never with time: nothing can boil. `?wdbok=0` shows the smooth ramps.
 */
export const BOKASHI = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdbok') === '0'),
  /** the fade front's wander: how far (in fades) and how often along the wipe (cycles per fade length) */
  rag: 0.16,
  ragF: 1.3,
  /** the brush's streaks: how far they carry the pigment (in fades), how many across one fade, how long (cycles along) */
  streak: 0.13,
  streakN: 46,
  streakL: 0.55,
  /** the strokes' soft bands: how many across one fade and how deep (0 = none, under 1 keeps the ramp monotonic) */
  bands: 4,
  band: 0.5,
  /** per block: the sky's top band and the sea's far edge (a share of the above; 0 = that block stays smooth) */
  sky: 1,
  sea: 0.8,
};
const bkf = (v: number) => v.toFixed(4);
/**
 * THE LOW SKY WIPED (sweep 10, round 8): the door shot (49.7-53.2) looks up from the field and sees only the sky's lower
 * ramps (dawn at the horizon, then the pale band), which were smooth: a clean digital gradient beside printed walls. With
 * `skyWipe` (a view param, 0..1) those two ramps go through the same hand wipe as the top band (BOKASHI), so the brush's
 * streaks run along them too. `k`: how strongly at skyWipe 1. `?wdskylow=0` keeps them smooth.
 */
/**
 * THE SEA ENGRAVED (sweep 10, round 8, fifth stretch): the sea's printed wave lines live on the water (world units), so at
 * a low look they get finer than a pixel and fade, and the sea is a flat blue band. With this the sea also takes an
 * engraver's lines cut in the sheet (design px, short side 1080): level lines every `gap` px with a slow hand wobble,
 * in the sea's deep ink (`ink`; the water between a little paler, `lift`), thicker where the water is deeper (`thin`..`thick`, a share of the gap), at `amt`. They are
 * fixed to the paper, as the sheet's other marks are, so they hold still when the camera moves; only the sea's shore
 * moves over them. No time term. `?wdsealine=0` gives the landed picture.
 */
export const SEA_LINE = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdsealine') === '0'),
  gap: 7.0,
  thin: 0.14,
  thick: 0.3,
  amt: 0.8,
  /** how much of the water's own pale wave lines the cut lines replace (they beat against each other near the shore) */
  over: 1.0,
  /** the water between the lines, a little paler (the cut lines carry the dark) */
  lift: 1.12,
  /** the lines' ink: the sea's deep ink, darkened */
  ink: 0.45,
};
export const SKY_LOW = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdskylow') === '0'),
  k: 2.5,
};
/**
 * THE PUSH PRINTED (sweep 10, round 11): v2's push into the works (16:9, 57.5-63.74) closes the lens to 4 degrees, and
 * there the left third of the frame is the far mountain's misty flank (it reads as an even sky) over the near hill's
 * end, a flat green triangle: smooth ramps and a hairline ridge, untextured geometry beside the printed wall. With
 * the view param `pushPrint` (0..1; off by default, so every other view draws as before) the hills are printed as
 * the door shot's sky is: their ridge-to-mist bokashi goes through the hand wipe (BOKASHI's streaks, `wipe` as
 * SKY_LOW.k; `fine` times finer, so they are the door sky's size at the push's close range and vanish at a distance), the near ridge takes a key line of the main sheet's weight (`key`, screen px; half of it shows, the line
 * sits inside the hill) with a knife's wobble (`wobble` world units, `wobbleF` cycles a unit), and a wiped fade to
 * paper rises `foot` world units from each hill's foot (`footAmt`). One more of the main sheet's cloud bars (`bar`,
 * the same cloudBand, fill and key as CL) lies across the far flank as a mist bar; it drifts as CL's do, keeps its
 * proportions, and comes in by its ink alone (opacity `pushBar`, default `pushPrint`; round 11 second run: it used to grow
 * from a hairline). The key line comes in by ink too, at its full weight. `?wdpushprint=0` keeps the push as it was.
 */
export const PUSH_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdpushprint') === '0'),
  wipe: 1.8,
  /** the wipe's marks this many times finer than the sky's (the push sees a few world units, the brush is the sheet's) */
  fine: 3.0,
  /** the wipe shows only close: all of it at near[0] world units a pixel or less, none at near[1] (the push: 62.0 on, half at 61.0) */
  near: [0.02, 0.05] as [number, number],
  key: 9.0,
  wobble: 0.06,
  wobbleF: 0.55,
  foot: 1.4,
  footAmt: 0.7,
  /** where at t = 0 (x drifts by t x speed x wind x 2, as CL's do), its size and the cut of its scallops */
  bar: { x: -2.9, y: 5.0, z: -215, w: 14, h: 0.8, speed: 0.15, seed: 7.3 },
};

const COMMON_FRAG_HEAD = /* glsl */ `
uniform float uPass, uWet, uKeyPass, uHeat, uInkOver, uTime;
uniform vec3 uPaperCol;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
${BOKASHI.on ? `// BOKASHI: a ramp's coordinate t (0..1 across the fade) as a hand wipes it. q = the block's own place, in fade
// lengths: x along the wipe, y across it (fixed to the picture, so the brush marks never slide); k scales it
// (0 = the smooth ramp). The streaks fade where they would be finer than the screen.
float wdWipe(float t, vec2 q, float seed, float k){
  float rag = (wdFbm(vec2(q.x * ${bkf(BOKASHI.ragF)} + seed, seed * 1.7)) - 0.5) * ${bkf(BOKASHI.rag)};
  float fq = ${bkf(BOKASHI.streakN)};
  float fw = fwidth(q.y) * fq;
  float fine = 1.0 - smoothstep(0.22, 0.5, fw);
  float fine2 = 1.0 - smoothstep(0.08, 0.2, fw);
  float st = (wdNoise(vec2(q.x * ${bkf(BOKASHI.streakL)} + seed, q.y * fq)) - 0.5) + (wdNoise(vec2(q.x * ${bkf(BOKASHI.streakL * 2.3)} + seed + 7.0, q.y * fq * 2.7)) - 0.5) * 0.5 * fine2;
  // the hairs show most where the pigment thins
  float thin = 1.0 - smoothstep(0.1, 0.95, t);
  float tt = t + (rag + st * ${bkf(BOKASHI.streak)} * (0.35 + 0.65 * thin) * fine) * k;
  float bn = 6.2832 * ${bkf(BOKASHI.bands)};
  tt += k * ${bkf(BOKASHI.band)} * sin(bn * tt + 3.0 * wdNoise(vec2(q.x * 0.6 + seed, 3.3))) / bn;
  return tt;
}` : 'float wdWipe(float t, vec2 q, float seed, float k){ return t; }'}
// finish: the sheet under everything, the pass (baren), heat, black ink over all
vec3 wdFinishH(vec3 col, vec3 sheet, vec2 px, float seed, float heatK){
  float cover = wdBaren(px, uPass, seed);
  col = mix(sheet, col, cover);
  col = wdHeat(col, uHeat * heatK);
  // printed black-on-black (wd-print INK_TONE): a trace of the block's own value under the black, a sheen from the lamp
  vec3 inkc = wdBlackOn(col, vec3(0.055, 0.047, 0.04) * (1.0 + wdPaper(px).x * 0.25), vClip);
  // black ink rolls over the sheet from the top, a wiped edge
  float over = smoothstep(0.0, 0.08, uInkOver * 1.3 - (0.5 - vClip.y / vClip.w * 0.5) * 0.3 + (wdFbm(px * 0.01) - 0.5) * 0.08);
  return mix(col, inkc, clamp(over, 0.0, 1.0) * step(0.001, uInkOver));
}
vec3 wdFinish(vec3 col, vec3 sheet, vec2 px, float seed){ return wdFinishH(col, sheet, px, seed, 1.0); }
vec3 wdSheet(vec2 px){ vec3 p = wdPaper(px); return uPaperCol * (1.0 + p.x * 0.06 + p.y * 0.015) - p.z * 0.1; }
`;

/**
 * THE WORKS AS A PRINT SEEN CLOSE (sweep 10, round 3). When the camera goes into the sheet (v1's door shot, 49.7-53.2,
 * and the push to the window, 58-63.8) the works were flat grey boxes on a plain court: a set, not a print. Now each
 * thing is drawn the way a block cutter would draw it, and all of it fades to the old flat tone at a distance, so
 * the locked view keeps its calm:
 *  - the halls' walls (`HALL_FRAG`): every board's line is cut by hand (it swells, thins and the knife lifts), boards
 *    butt end to end, each a touch lighter or darker, and the block's own wood grain shows in the ink (mokume);
 *  - a second, darker block (`eave`): the roof's shadow hangs under the saw-teeth with a hand-cut edge, and each
 *    stone sill throws a thin one. This block stays at every distance (it is flat, it cannot shimmer);
 *  - the chimneys take brick courses (`courses`); the court and the road take wear, short cut marks lying along
 *    them (`court`);
 *  - the walkers' key line is cut bolder close up and their colour blocks land a hair off it (wd-folk `KEY_LINE`,
 *    `FIG_SLIP`).
 * Everything is a function of the thing's own coordinates (the wall's, the ground's), never of time or the screen.
 * `?wdworks=0` shows the works as they were.
 */
export const WORKS_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdworks') === '0'),
  /** the boards' cut lines: how much a line's weight swells and thins along it (0..1), the share of a line the knife
   *  skips (0 = unbroken), a board's mean length (world) and the weight of the butt joint's tick, how far one board's
   *  tone may differ from the next (0.05 = 5%), how much heavier the cut lines print close up (1 = as far off) */
  boards: { swell: 0.6, skip: 0.3, length: 2.7, end: 0.7, tone: 0.055, weight: 1.6 },
  /** the block's wood grain in the wall's ink: its strength (0 = none) and how many rings cross one unit of wall */
  grain: { amt: 2.2, rings: 1.9 },
  /** the second block: the roof's shadow under the saw-teeth: how far down the wall it hangs (world), how far it
   *  leans to the right, its hand-cut edge's wander (a share of `depth`), its tone (what the wall's ink is multiplied by);
   *  `sill`: the depth of the thin shadow under each stone sill */
  eave: { depth: 0.36, lean: 0.1, rag: 0.22, tone: [0.73, 0.74, 0.8] as [number, number, number], sill: 0.07 },
  /** the chimneys' brick courses: rows per unit, line width (a share of a row), strength */
  courses: { rows: 3.4, width: 0.1, amt: 0.3 },
  /** the court's and the road's scuffs: one mark per `cell` (world x, z), each `len` long and `deep` front to back at most,
   *  the share of cells that carry one, its strength */
  court: { cell: [1.5, 1.3] as [number, number], len: 0.2, deep: 0.15, share: 0.5, amt: 0.22 },
};
const wkf = (v: number) => v.toFixed(4);

/** the halls' walls (WORKS_PRINT): fillMaterial's stone bokashi and clapboard block, cut by hand, with a shadow block.
 *  It takes fillMaterial's uniforms (so passes, heat and the black overprint reach it as before) plus `uHall`
 *  (the hall's width, wall height, teeth, number) and `uNoSill` (the local x range with no windows: the door) */
const HALL_FRAG = /* glsl */ `
uniform vec3 uInk, uInk2, uPatInk, uPaperCol, uShadeTone;
uniform float uDensity, uPass, uWet, uAlpha, uGrainAmt, uGrainScale, uGrainAng;
uniform float uBokA, uBokB, uBokWob, uBokPow, uPatScale, uPatAmt, uPatW, uSeed, uHeat;
uniform vec4 uOver, uHall;
uniform vec2 uNoSill;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
// the saw-tooth roofline over local x (the wall's own outline)
float roofY(float x){
  float u = fract(x / (uHall.x / uHall.z));
  return uHall.y + 1.3 * (u < 0.85 ? u / 0.85 : (1.0 - u) / 0.15);
}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  vec2 p = vLocal.xy;
  float fy = max(fwidth(p.y), 1e-5);
  float fx = max(fwidth(p.x), 1e-5);
  // the wall's bokashi, as fillMaterial wipes it
  float a = p.y + (wdFbm(p * 0.9 + uSeed) - 0.5) * uBokWob;
  a += (wdNoise(vec2(px.x * 0.02, px.y * 0.6) + uSeed) - 0.5) * abs(uBokB - uBokA) * 0.06;
  vec3 ink = mix(uInk2, uInk, pow(clamp((a - uBokA) / (uBokB - uBokA), 0.0, 1.0), uBokPow));
  // the boards: one cut line under each, wobbling as before; near enough to see, it swells, thins and skips
  float q = p.y * uPatScale;
  float fw = fy * uPatScale;
  float seen = 1.0 - smoothstep(0.25, 0.5, fw);
  float close = 1.0 - smoothstep(0.06, 0.2, fw);
  float qw = q + (wdNoise(vec2(p.x * uPatScale * 0.35, floor(q)) + uSeed) - 0.5) * 0.14;
  float d = abs(fract(qw) - 0.5);
  float b = floor(qw + 0.5) + uHall.w * 31.0;
  float hw = uPatW * 0.5 * (1.0 + ${wkf(WORKS_PRINT.boards.swell)} * close * (wdNoise(vec2(p.x * 1.9 + b * 3.7, b)) * 2.0 - 1.0));
  float line = 1.0 - smoothstep(hw - fw, hw + fw, d);
  float cut = smoothstep(${wkf(WORKS_PRINT.boards.skip)} - 0.07, ${wkf(WORKS_PRINT.boards.skip)} + 0.07, wdNoise(vec2(p.x * 0.85 + b * 5.1, b * 1.3 + 9.0)));
  line *= mix(1.0, cut, close) * seen;
  // boards butt end to end: a short tick at each joint, and each board a touch lighter or darker than the next
  float L = ${wkf(WORKS_PRINT.boards.length)};
  float xj = (p.x + wdHash(vec2(b, 3.1)) * L) / L;
  float dj = abs(fract(xj) - 0.5) * L;
  float tick = (1.0 - smoothstep(0.012 - fx, 0.012 + fx, dj)) * (1.0 - smoothstep(0.012, 0.03, fx)) * ${wkf(WORKS_PRINT.boards.end)};
  float tone = wdHash(vec2(b, floor(xj + 0.5) + 17.0)) - 0.5;
  ink *= 1.0 + tone * ${wkf(WORKS_PRINT.boards.tone * 2)} * close;
  ink = mix(ink, uPatInk, min(max(line, tick) * uPatAmt * mix(1.0, ${wkf(WORKS_PRINT.boards.weight)}, close), 1.0));
  // the second block: the roof's shadow under the saw-teeth, and a thin one under each stone sill (flat, hand-cut)
  float rag = (wdNoise(vec2(p.x * 2.1 + uHall.w * 7.0, 4.4)) - 0.5) * 2.0 * ${wkf(WORKS_PRINT.eave.rag)};
  float sd = roofY(p.x - ${wkf(WORKS_PRINT.eave.lean)}) - p.y - ${wkf(WORKS_PRINT.eave.depth)} * (1.0 + rag);
  float shade = 1.0 - smoothstep(-fy, fy, sd);
  float wi = floor((p.x - 0.7) / 1.1 + 0.5);
  float wx = 0.7 + wi * 1.1;
  float hasW = step(0.0, wi) * step(wi, floor(uHall.x / 1.1) - 0.5) * (1.0 - step(uNoSill.x, wx) * step(wx, uNoSill.y));
  float sy = uHall.y * 0.55 - 0.45 - ${wkf(HALL_WINDOW.sill.h)};
  vec2 sq = vec2(abs(p.x - wx - 0.035) - ${wkf(HALL_WINDOW.sill.w / 2)}, abs(p.y - sy + ${wkf(WORKS_PRINT.eave.sill / 2)}) - ${wkf(WORKS_PRINT.eave.sill / 2)});
  shade = max(shade, (1.0 - smoothstep(-fy, fy, max(sq.x, sq.y))) * hasW * (1.0 - smoothstep(0.02, 0.05, fy)));
  ink *= mix(vec3(1.0), uShadeTone, shade);
  // the block's wood grain: fillMaterial's take, and close up the board's own rings in the ink (mokume)
  vec2 gp = p;
  float grain = wdGrain(gp + uSeed * 13.0, uGrainScale, uGrainAng);
  float ring = wdGrain(vec2(p.x * 0.3 + b * 2.7, p.y * ${wkf(WORKS_PRINT.grain.rings)}), 1.0, 0.0);
  float ringSeen = 1.0 - smoothstep(0.035, 0.09, fy * ${wkf(WORKS_PRINT.grain.rings)});
  float dens = uDensity * wdTake(px, paper, grain, uGrainAmt) * (1.0 + ring * 0.05 * ${wkf(WORKS_PRINT.grain.amt)} * ringSeen);
  float cover = wdBaren(px, uPass, uSeed);
  dens *= cover;
  dens *= 1.0 + uWet * (0.18 + 0.25 * (wdFbm(px * 0.02 + uSeed) - 0.5));
  vec3 col = wdLay(sheet, ink, clamp(dens, 0.0, 1.06));
  col *= 1.0 - 0.025 * clamp(-paper.x, 0.0, 1.0) * dens;
  col = wdHeat(col, uHeat);
  vec3 over = uOver.rgb * (1.0 + paper.x * 0.05);
  if(dot(uOver.rgb, vec3(0.3333)) < 0.12) over = wdBlackOn(col, over, vClip);
  col = mix(col, over, uOver.a);
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;

/** the lit window's spill on the wall (HALL_WINDOW.spill): machine blue printed as a bokashi wiped out to nothing, an
 *  uneven hand-wiped edge, the block's grain in it, stronger under the window than over it */
const SPILL_FRAG = /* glsl */ `
uniform vec3 uCol;
uniform float uA;
uniform vec2 uR;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec2 q = vLocal.xy / uR;
  float wob = (wdFbm(vLocal.xy * 3.0 + 7.1) - 0.5) * 0.22;
  float d = length(q * vec2(1.0, q.y > 0.0 ? 2.2 : 1.0)) + wob;
  float g = wdGrain(vLocal.xy * vec2(1.0, 3.0), 1.4, 0.0);
  float a = pow(1.0 - smoothstep(0.0, 1.0, d), 1.6) * wdTake(px, paper, g, 0.35);
  gl_FragColor = vec4(wdToHDR(uCol), clamp(a * uA, 0.0, 1.0));
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uHorizon;
uniform float uDim, uHorizonY, uTopY, uLowWipe;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  float e = (vWorld.y - uHorizonY) / (uTopY - uHorizonY);
  float wob = (wdFbm(vec2(vWorld.x * 0.006, vWorld.y * 0.02)) - 0.5) * 0.06 + (wdNoise(vec2(px.x * 0.015, px.y * 0.5)) - 0.5) * 0.02;
  // dawn at the horizon, pale sky, then the Prussian band wiped down from the top (ichimonji bokashi)
  // (SKY_LOW: with uLowWipe the two lower ramps are wiped as the top band is)
  vec2 qs = vec2(vWorld.x / (uTopY - uHorizonY), e);
  float tH = wdWipe((e + wob * 0.5) / 0.12, qs / 0.12, 5.0, uLowWipe);
  float tM = wdWipe((e + wob - 0.08) / 0.42, qs / 0.42, 7.0, uLowWipe);
  vec3 col = mix(uHorizon, uLow, smoothstep(0.0, 1.0, tH));
  col = mix(col, uMid, smoothstep(0.0, 1.0, tM));
  // (BOKASHI: the band as a hand wipes it; the streaks run along the sky)
  float tTop = wdWipe((e + wob * 1.4 - 0.55) / 0.43, vec2(vWorld.x / (uTopY - uHorizonY), e) / 0.43, 11.0, ${bkf(BOKASHI.sky)});
  col = mix(col, uTop, smoothstep(0.0, 1.0, tTop));
  // the block's grain, faint, horizontal
  float g = wdGrain(vWorld.xy * vec2(0.02, 0.05), 1.0, 0.02);
  col = wdLay(sheet, col, wdTake(px, paper, g, 0.9));
  // heat shimmer: printed wavy lines low in a hot sky
  if(uHeat > 0.05){
    float hy = e * 34.0 + sin(vWorld.x * 0.05 + uTime * 0.6 + floor(e * 34.0) * 1.7) * 0.25;
    float line = 1.0 - smoothstep(0.06, 0.06 + fwidth(hy) * 1.5, abs(fract(hy) - 0.5));
    float band = smoothstep(0.45, 0.05, e) * smoothstep(-0.02, 0.03, e);
    float broken = step(0.35, wdNoise(vec2(vWorld.x * 0.03, floor(hy))));
    col = mix(col, col * vec3(0.86, 0.8, 0.7), line * band * broken * smoothstep(0.05, 0.5, uHeat));
  }
  // the swarm dims the whole sky a little
  col *= 1.0 - uDim * 0.35;
  col = wdFinish(col, sheet, px, 3.0);
  gl_FragColor = vec4(wdToHDR(col), 1.0);
}`;

const SUN_FRAG = /* glsl */ `
uniform vec3 uSun, uHalo;
uniform float uDim, uR;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec2 p = vLocal.xy / uR;
  float r = length(p);
  float fw = fwidth(r);
  // the bokashi halo: a ring of pigment wiped out to nothing
  float ang = atan(p.y, p.x);
  float wob = (wdNoise(vec2(ang * 3.0, 1.0)) - 0.5) * 0.05;
  // the halo: a printed ring of rose, wiped toward its outer edge, with the wipe's streaks
  float k = clamp((r - 1.0) / (0.34 + wob), 0.0, 1.0);
  float streak = wdNoise(vec2(ang * 40.0, r * 3.0)) - 0.5;
  float halo = (1.0 - smoothstep(0.55, 1.0, k + streak * 0.25)) * 0.5 * step(1.0 - fw, r);
  halo *= 1.0 - smoothstep(1.0 - fw, 1.0 + fw, k);
  float disc = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
  vec3 paper = wdPaper(px);
  vec3 col = uHalo;
  float a = halo * (1.0 + paper.y * 0.1);
  // flat disc with grain
  float g = wdGrain(vLocal.xy * 0.08, 1.0, 0.3);
  vec3 sun = mix(wdSheet(px), uSun, clamp(wdTake(px, paper, g, 0.8), 0.0, 1.0));
  col = mix(col, sun, disc);
  a = max(a, disc);
  // the swarm: rings of orbiting panels printed as dots, covering the disc
  if(uDim > 0.0){
    float ang = atan(p.y, p.x);
    float ring = r * 9.0;
    float ri = floor(ring);
    float sp = 0.6 + mod(ri * 0.37, 0.5);
    float aa = ang * (10.0 + ri * 5.0) / 6.2831 + uTime * sp * (mod(ri, 2.0) < 1.0 ? 1.0 : -1.0) * 0.4;
    vec2 cell = vec2(fract(aa) - 0.5, fract(ring) - 0.5);
    float keep = step(wdHash(vec2(floor(aa), ri)), uDim * 1.15);
    float dot_ = (1.0 - smoothstep(0.26, 0.34, length(cell * vec2(1.0, 1.0)))) * keep * step(r, 1.9);
    col = mix(col, vec3(0.1, 0.09, 0.08), dot_);
    a = max(a, dot_);
    col *= 1.0 - uDim * 0.25 * disc;
  }
  col = wdFinish(col, wdSheet(px), px, 5.0);
  if(a < 0.003) discard;
  gl_FragColor = vec4(wdToHDR(col), a * step(0.001, uPass));
}`;

const HILL_FRAG = /* glsl */ `
uniform vec3 uRidge, uBase, uKey, uMach;
uniform float uSeed, uAmp, uBaseY, uMachines, uMist, uX0, uX1;
${COMMON_FRAG_HEAD}
float ridge(float x){
  float r = uBaseY + uAmp * (0.55 + 0.3 * sin(x * 0.018 + uSeed) + 0.18 * sin(x * 0.047 + uSeed * 2.1) + 0.07 * sin(x * 0.13 + uSeed * 3.7));
  // the range slopes down into the sea at its ends
  float tap = smoothstep(uX1, uX1 - uAmp * 2.2, x) * smoothstep(uX0, uX0 + uAmp * 1.5, x);
  return mix(-6.0, r, sqrt(tap));
}
void main(){
  vec2 px = wdDesignPx(vClip);
  float h = ridge(vWorld.x);
  float d = vWorld.y - h;
  float fw = fwidth(d);
  if(d > fw) discard;
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  // bokashi down from the ridge into mist
  float k = clamp((h - vWorld.y) / (uAmp * 0.9), 0.0, 1.0);
  vec3 col = mix(uRidge, uBase, smoothstep(0.0, 1.0, pow(k, 0.7)));
  col = mix(col, uPaperCol, smoothstep(0.55, 1.0, k) * uMist);
  float g = wdGrain(vWorld.xy * vec2(0.05, 0.1), 1.0, -0.15);
  col = wdLay(sheet, col, wdTake(px, paper, g, 0.8));
  // machines tiling the hills: a crystalline hex lattice spreading from the right
  if(uMachines > 0.0){
    vec2 q = vec2(vWorld.x * 0.5, vWorld.y * 0.58);
    vec2 r = vec2(1.0, 1.732);
    vec2 h1 = mod(q, r) - r * 0.5;
    vec2 h2 = mod(q - r * 0.5, r) - r * 0.5;
    vec2 g2 = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
    float hex = max(abs(g2.x) * 0.866 + abs(g2.y) * 0.5, abs(g2.y));
    float edge = smoothstep(0.38, 0.42, hex);
    float front = smoothstep(-30.0, 30.0, vWorld.x - (220.0 - uMachines * 560.0) + (wdFbm(q * 0.05) - 0.5) * 80.0);
    col = mix(col, mix(uMach, uKey, edge * 0.7), front * 0.85);
  }
  // the ridge's keyline
  float key = wdKeyAA(d, 2.2 * (0.8 + 0.4 * wdNoise(vec2(vWorld.x * 0.05, uSeed))));
  key *= step(0.001, uKeyPass) * smoothstep(0.0, 0.02, uKeyPass * 1.02 - (vWorld.x + 400.0) / 800.0);
  vec3 outc = wdFinish(col, sheet, px, uSeed);
  outc = mix(outc, mix(uKey, vec3(0.2, 0.18, 0.16), uInkOver), key);
  float a = 1.0 - smoothstep(-fw, fw, d);
  gl_FragColor = vec4(wdToHDR(outc), 1.0);
  if(a < 0.5) discard;
}`;

/** PUSH_PRINT's hills: HILL_FRAG with the push's lines put in (a second program, used only while `pushPrint` > 0, so
 *  every other view runs HILL_FRAG's own program and draws exactly as before). Each anchor must be in HILL_FRAG. */
const HILL_FRAG_PUSH = ((): string => {
  let f = HILL_FRAG;
  const put = (anchor: string, text: string, after = true) => {
    if (!f.includes(anchor)) throw new Error(`HILL_FRAG_PUSH: anchor missing: ${anchor}`);
    f = f.replace(anchor, after ? anchor + text : text + anchor);
  };
  put('uniform float uSeed, uAmp, uBaseY, uMachines, uMist, uX0, uX1;', '\nuniform float uPushPrint;');
  // the ridge as a knife cut it, a little wobble (whole from the first frame: the shape never changes, under a pixel there)
  put('  float h = ridge(vWorld.x);', `
  h += ${bkf(PUSH_PRINT.wobble)} * (wdFbm(vec2(vWorld.x * ${bkf(PUSH_PRINT.wobbleF)}, uSeed * 3.1)) - 0.5) * 2.0;`);
  // the ridge-to-mist bokashi wiped by hand, as the door shot's sky is (BOKASHI's streaks, level, as the sky's run),
  // only seen close: none at near[1] world units a pixel and wider, all at near[0]
  put('  float k = clamp((h - vWorld.y) / (uAmp * 0.9), 0.0, 1.0);', `
  float pClose = uPushPrint * (1.0 - smoothstep(${bkf(PUSH_PRINT.near[0])}, ${bkf(PUSH_PRINT.near[1])}, fwidth(vWorld.y)));
  k = clamp(wdWipe(k, vec2(vWorld.x, -vWorld.y) * ${bkf(PUSH_PRINT.fine)} / (uAmp * 0.9), uSeed * 5.0, pClose * ${bkf(PUSH_PRINT.wipe)}), 0.0, 1.0);`);
  // a wiped fade to the hill's foot, into its own mist
  put('  col = mix(col, uPaperCol, smoothstep(0.55, 1.0, k) * uMist);', `
  float tf = wdWipe(clamp(vWorld.y / ${bkf(PUSH_PRINT.foot)}, 0.0, 1.0), vec2(vWorld.x, vWorld.y) * ${bkf(PUSH_PRINT.fine)} / ${bkf(PUSH_PRINT.foot)}, uSeed * 9.0, pClose * ${bkf(PUSH_PRINT.wipe)});
  col = mix(col, mix(uBase, uPaperCol, uMist), (1.0 - smoothstep(0.0, 1.0, clamp(tf, 0.0, 1.0))) * ${bkf(PUSH_PRINT.footAmt)} * uPushPrint);`);
  // the main sheet's weight of key line at the push's close range, its pressure varying along the cut; it comes in by
  // ink (its density eases with pushPrint), never by growing thicker
  put('  float key = wdKeyAA(d, 2.2 * (0.8 + 0.4 * wdNoise(vec2(vWorld.x * 0.05, uSeed))));', `
  key = max(key, uPushPrint * wdKeyAA(d, ${bkf(PUSH_PRINT.key)} * (0.75 + 0.5 * wdNoise(vec2(vWorld.x * ${bkf(PUSH_PRINT.wobbleF * 1.7)}, uSeed + 2.0)))));`);
  return f;
})();

const BOARD_FRAG = /* glsl */ `
uniform sampler2D uTex;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  vec3 ink = texture2D(uTex, vUv).rgb;
  vec3 col = wdLay(sheet, ink, wdTake(px, paper, 0.0, 0.0));
  col = wdFinish(col, sheet, px, 11.0);
  gl_FragColor = vec4(wdToHDR(col), 1.0);
}`;

/** the printed road as stretches for the ground's shader: [x, z, joined to the previous point, width], sampled from wd-gait */
const ROAD_POINTS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const near = new Lane(ROAD_NEAR, 0);
  const NN = 8;
  for (let i = 0; i <= NN; i++) {
    const p = near.at((i / NN) * near.length);
    out.push([p.x, p.z, i === 0 ? 0 : 1, ROAD_W.main]);
  }
  const main = new Lane(ROAD_MAIN, 0);
  const NM = 38;
  // the causeway is the first stretch, up to the junction: it narrows into the road over the last of it
  const joinS = main.length - 60;
  for (let i = 0; i <= NM; i++) {
    const s = (i / NM) * main.length;
    const p = main.at(s);
    const u = Math.min(1, Math.max(0, (s - joinS + 6) / 6));
    out.push([p.x, p.z, i === 0 ? 0 : 1, ROAD_W.causeway + (ROAD_W.main - ROAD_W.causeway) * u]);
  }
  return out;
})();
/** the road's key line, design px */
const ROAD_KEY_PX = '1.6';

const avf = (v: number) => v.toFixed(4);
const GROUND_FRAG = /* glsl */ `
uniform vec3 uLeaf, uLeafPale, uEarth, uRoad, uSea, uSeaDeep, uKey, uGlass, uGlassPale, uLot;
uniform float uField, uGlassAmt, uShoreX, uShoreZ, uShoreK, uFactZ, uFactX, uAerial;
uniform vec4 uRoadPts[${ROAD_POINTS.length}];
${COMMON_FRAG_HEAD}
float hash2(vec2 c){ return wdHash(c * 0.731 + 11.3); }
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  vec2 w = vWorld.xz;
  float dist = length(vWorld - cameraPosition);
  // haze toward the horizon (the printer's paler block for distance)
  float far = smoothstep(30.0, 320.0, dist);
  // the sea: beyond the shore
  float shore = uShoreX + uShoreK * (w.y - uShoreZ) + sin(w.y * 0.05) * 3.0;
  float seaD = w.x - shore;
  // the road and the causeway (wd-gait's points; a walker's feet land on what this prints): distance to the nearest
  // stretch, less that stretch's half width
  float roadD = 1e6;
  for(int i = 0; i < ${ROAD_POINTS.length - 1}; i++){
    vec4 A = uRoadPts[i];
    vec4 B = uRoadPts[i + 1];
    if(B.z < 0.5) continue;
    vec2 ab = B.xy - A.xy;
    float h = clamp(dot(w - A.xy, ab) / dot(ab, ab), 0.0, 1.0);
    roadD = min(roadD, length(w - A.xy - ab * h) - mix(A.w, B.w, h) * 0.5);
  }
  // parcels: a patchwork of farm fields with dikes between them
  vec2 cellSize = vec2(7.0, 9.0);
  vec2 cp = w / cellSize;
  cp.x += floor(cp.y) * 0.37;
  vec2 cell = floor(cp);
  vec2 f = fract(cp);
  float h = hash2(cell);
  // parcels nearest the factory are converted first
  float toFact = length((w - vec2(uFactX, uFactZ)) * vec2(0.6, 1.0));
  // a parcel stays farmed while its score (far from the factory, plus a little luck) beats the threshold
  float score = toFact / 120.0 + h * 0.3;
  float isFarm = step((1.0 - uField) * 1.15, score);
  float isGlass = step(0.5, smoothstep(0.0, 1.0, uGlassAmt * 1.3 - h * 0.3 - (1.0 - toFact / 160.0) * 0.0)) * (1.0 - isFarm);
  // rows in each parcel: a parcel-specific direction (along or across)
  float along = step(0.5, hash2(cell + 7.0));
  float rowCoord = along > 0.5 ? (w.x + h * 3.0) * 3.2 : (w.y + h * 5.0) * 2.2;
  float rfw = fwidth(rowCoord);
  float rows = 1.0 - smoothstep(0.1 - rfw, 0.1 + rfw, abs(fract(rowCoord) - 0.5));
  rows *= 1.0 - smoothstep(0.3, 0.6, rfw);
  vec3 farm = mix(uLeaf, uLeafPale, 0.25 + 0.2 * h);
  farm = mix(farm, uLeaf * 0.82, rows * 0.55);
  // bare earth, furrowed
  vec3 earth = mix(uEarth, uRoad, 0.25 + 0.3 * hash2(cell + 3.0));
  float fur = 1.0 - smoothstep(0.08, 0.08 + fwidth(w.x * 0.7) * 1.5, abs(fract(w.x * 0.7 + h) - 0.5));
  fur *= 1.0 - smoothstep(0.3, 0.6, fwidth(w.x * 0.7));
  earth = mix(earth, earth * 0.88, fur * 0.6);
  ${AERIAL_PRINT.on ? `// AERIAL_PRINT: from above, every bare field is furrowed by hand and the crop rows take more ink
  {
    vec2 fwW = vec2(fwidth(w.x), fwidth(w.y));
    float fo = along > 0.5 ? w.y : w.x;
    float fc0 = (along > 0.5 ? w.x : w.y) * ${avf(AERIAL_PRINT.furrow.per)} + h * 3.0;
    float ffw0 = (along > 0.5 ? fwW.x : fwW.y) * ${avf(AERIAL_PRINT.furrow.per)};
    float fid = floor(fc0);
    // each furrow wavers on its own, its weight swells and thins, and the knife lifts now and then
    float fcr = fract(fc0) - 0.5 + (wdNoise(vec2(fo * 0.3 + fid * 3.7, fid * 1.9 + h * 8.0)) - 0.5) * ${avf(AERIAL_PRINT.furrow.waver)};
    float fwt = ${avf(AERIAL_PRINT.furrow.weight)} * (1.0 + ${avf(AERIAL_PRINT.furrow.swell)} * (wdNoise(vec2(fo * 0.55 + fid * 5.1, fid * 0.7)) - 0.5) * 2.0);
    float fcut = smoothstep(${avf(AERIAL_PRINT.furrow.skip)}, ${avf(AERIAL_PRINT.furrow.skip + 0.06)}, wdNoise(vec2(fo / ${avf(AERIAL_PRINT.furrow.len)} + fid * 7.3, fid * 2.3 + h * 5.0)));
    float fline = (1.0 - smoothstep(fwt - ffw0, fwt + ffw0, abs(fcr))) * fcut * (1.0 - smoothstep(0.3, 0.6, ffw0));
    earth = mix(earth, earth * ${avf(AERIAL_PRINT.furrow.tone)}, fline * ${avf(AERIAL_PRINT.furrow.amt)} * uAerial);
    farm = mix(farm, uLeaf * ${avf(AERIAL_PRINT.rows.tone)}, rows * ${avf(AERIAL_PRINT.rows.amt)} * uAerial);
  }` : ''}
  // near the factory: paved lots
  earth = mix(earth, uLot, smoothstep(70.0, 30.0, toFact) * 0.8);
  // solar glass: panels in a grid, a pale glint
  // solar glass: rows of panels tilted to the sun, each printed with a wiped bokashi (pale at its top edge,
  // as a sheet of glass catches the sky), sumi frames, and a diagonal glint wiped across the rows
  vec2 gq = w * vec2(0.9, 0.55);
  vec2 gc = fract(gq);
  vec2 gf = abs(gc - 0.5);
  float gfw = fwidth(gq.x) + fwidth(gq.y);
  float gd = 0.5 - max(gf.x, gf.y);
  float gline = 1.0 - smoothstep(0.035, 0.035 + gfw, gd);
  gline *= 1.0 - smoothstep(0.35, 0.7, gfw);
  vec3 glass = mix(uGlass, uGlassPale, smoothstep(0.15, 1.0, gc.y) * 0.75);
  float glint = smoothstep(0.9, 0.99, sin((w.x * 0.09 - w.y * 0.05) * 6.2831 + 1.3) * 0.5 + 0.5);
  glass = mix(glass, vec3(0.95, 0.94, 0.9), glint * 0.55 * (1.0 - smoothstep(0.3, 0.7, gfw)));
  glass = mix(glass, uKey, gline * 0.8);
  vec3 col = mix(earth, farm, isFarm);
  col = mix(col, glass, isGlass);
  // dikes between parcels (keylines, thin, fading with distance)
  vec2 ef = min(f, 1.0 - f) * cellSize;
  float ed = min(ef.x, ef.y);
  // (AERIAL_PRINT.dike: from above the dikes are real key lines, their weight uneven along the cut)
  float dikeW = 1.6${AERIAL_PRINT.on ? ` + uAerial * (${avf(AERIAL_PRINT.dike.w[0] - 1.6)} + ${avf(AERIAL_PRINT.dike.w[1] - AERIAL_PRINT.dike.w[0])} * wdNoise(vec2((ef.x < ef.y ? w.y : w.x) * ${avf(AERIAL_PRINT.dike.every)}, cell.x * 3.7 + cell.y * 9.1)))` : ''};
  float dike = wdKeyAA(ed, dikeW) * (1.0 - smoothstep(0.1, 0.45, far)) * step(0.001, uKeyPass);
  // road
  vec3 road = uRoad * (1.0 + paper.y * 0.05);
  float onRoad = 1.0 - smoothstep(-fwidth(roadD), fwidth(roadD), roadD);
  // the forecourt: flagstones in front of the first halls, the road runs out onto it
  vec2 fq = abs(w - vec2(${FORECOURT.x.toFixed(2)}, ${FORECOURT.z.toFixed(2)})) - vec2(${FORECOURT.hx.toFixed(2)}, ${FORECOURT.hz.toFixed(2)});
  float courtD = max(fq.x, fq.y) + (wdNoise(w * 0.22) - 0.5) * 0.12;
  float onCourt = 1.0 - smoothstep(-fwidth(courtD), fwidth(courtD), courtD);
  vec2 fl = vec2(w.x * 0.55 + floor(w.y * 0.8) * 0.37, w.y * 0.8);
  vec2 ff = abs(fract(fl) - 0.5);
  float ffw = fwidth(fl.x) + fwidth(fl.y);
  float flag = (1.0 - smoothstep(0.455 - ffw, 0.455 + ffw, max(ff.x, ff.y))) ;
  vec3 stones = mix(mix(uLot, uRoad, 0.45), uRoad * 0.72, (1.0 - flag) * (1.0 - smoothstep(0.08, 0.3, ffw)) * 0.75);
  stones *= 0.97 + 0.06 * hash2(floor(fl));
  col = mix(col, stones, onCourt);
  // the road runs over it, paler, and fades into the stones near the door
  col = mix(col, road, onRoad * (1.0 - onCourt * 0.55));
  float roadKey = wdKeyAA(roadD, ${ROAD_KEY_PX}) * (1.0 - onCourt);
  float courtKey = wdKeyAA(courtD, 1.4) * step(w.y, -64.2) * (1.0 - onRoad);
  ${WORKS_PRINT.on ? `// WORKS_PRINT.court: wear on the court and the road, short cut marks lying along them (each fixed to its place on
  // the ground; gone before it would be thinner than a line on screen)
  {
    vec2 cs = vec2(${wkf(WORKS_PRINT.court.cell[0])}, ${wkf(WORKS_PRINT.court.cell[1])});
    vec2 sc = w / cs;
    sc.x += floor(sc.y) * 0.41;
    vec2 ci = floor(sc);
    float mh = hash2(ci + 31.0);
    vec2 mq = (fract(sc) - 0.5 - (vec2(hash2(ci + 5.0), hash2(ci + 9.0)) - 0.5) * 0.5) * cs;
    float len = ${wkf(WORKS_PRINT.court.len)} * (0.4 + 0.9 * hash2(ci + 13.0));
    float deep = ${wkf(WORKS_PRINT.court.deep)} * (0.5 + hash2(ci + 21.0));
    float mt = clamp(mq.x / len, -1.0, 1.0);
    float md = abs(mq.y - deep * 0.6 * sin(mt * 2.0 + mh * 6.0)) - deep * (1.0 - mt * mt);
    float mfw = max(fwidth(w.y), 1e-5);
    float mark = (1.0 - smoothstep(-mfw, mfw, md)) * step(abs(mq.x), len) * step(mh, ${wkf(WORKS_PRINT.court.share)});
    mark *= smoothstep(0.45, 1.1, deep / mfw);
    // (AERIAL_PRINT.lots: from above the paved lots by the works take the same marks)
    float lotA = smoothstep(70.0, 30.0, toFact) * (1.0 - isFarm) * (1.0 - isGlass) * step(seaD, 0.0) * uAerial * ${avf(AERIAL_PRINT.on ? AERIAL_PRINT.lots : 0)};
    col = mix(col, col * 0.7, mark * max(${wkf(WORKS_PRINT.court.amt)} * max(onCourt, onRoad), lotA));
  }` : ''}
  // the halls' own shadow on the stones: the sun is behind them (a flat block with a hand-cut edge)
  float hallShade = smoothstep(0.03, -0.03, w.y + 72.75 + (wdNoise(w * vec2(0.9, 0.1)) - 0.5) * 0.3) * step(3.3, w.x) * step(w.x, 21.2) * step(-74.2, w.y);
  col *= 1.0 - hallShade * 0.3;
  // the sea: Prussian with printed wave lines, deeper toward the horizon
  float onSea = smoothstep(-fwidth(seaD), fwidth(seaD), seaD) * step(w.y, uShoreZ + 30.0);
  float wl = w.y * 0.9 + sin(w.x * 0.11 + w.y * 0.05) * 0.6;
  float wfw = fwidth(wl);
  float waves = 1.0 - smoothstep(0.1 - wfw, 0.1 + wfw, abs(fract(wl) - 0.5));
  waves *= 1.0 - smoothstep(0.3, 0.6, wfw);
${SEA_LINE.on ? `  waves *= ${(1 - SEA_LINE.over).toFixed(3)}; // SEA_LINE: the cut lines take over from the water's own
` : ''}  // (BOKASHI: the deep far edge wiped along the horizon; the streaks run along the shore's far line)
  float tSea = wdWipe((dist - 40.0) / 290.0, vec2(w.x, -w.y) / 290.0, 23.0, ${bkf(BOKASHI.sea)});
  vec3 sea = mix(uSea, uSeaDeep, smoothstep(0.0, 1.0, tSea));
  sea = mix(sea, mix(uSea, vec3(0.92, 0.9, 0.84), 0.55), waves * 0.6);
${SEA_LINE.on ? `  // SEA_LINE: the engraver's level lines, cut in the sheet (design px), thicker in the deep water
  float sl = px.y / ${SEA_LINE.gap.toFixed(2)} + sin(px.x * 0.0061 + 1.3) * 0.32 + sin(px.x * 0.023) * 0.07;
  float sfw = max(fwidth(sl), 1e-4);
  float sw = mix(${SEA_LINE.thin.toFixed(3)}, ${SEA_LINE.thick.toFixed(3)}, smoothstep(0.0, 1.0, tSea));
  float sLine = 1.0 - smoothstep(sw - sfw * 0.7, sw + sfw * 0.7, abs(fract(sl) - 0.5));
  sea = mix(sea * ${SEA_LINE.lift.toFixed(3)}, uSeaDeep * ${SEA_LINE.ink.toFixed(3)}, sLine * ${SEA_LINE.amt.toFixed(3)});
` : ''}  col = mix(col, sea, onSea);
  float shoreKey = wdKeyAA(seaD, 2.2) * step(w.y, uShoreZ + 30.0);
  // distance: the far fields flatten into one pale printed tone, then into the paper
  vec3 flatFar = mix(mix(uLeaf, uEarth, 0.45 + 0.25 * (1.0 - uField)), uPaperCol, 0.25);
  col = mix(col, flatFar, smoothstep(0.25, 0.7, far) * (1.0 - onSea) * (1.0 - onRoad));
  col = mix(col, mix(col, uPaperCol, 0.35), far * (1.0 - onSea * 0.6));
  // AERIAL_PRINT.far: a wiped bokashi takes the far fields into the paper (the sea keeps its own)
  float aFar = (${AERIAL_FAR_GLSL}) * (1.0 - onSea);
  col = mix(col, mix(flatFar, uPaperCol, 0.6), aFar);
  float g = wdGrain(w * vec2(0.12, 0.08), 1.0, 0.0);
  col = wdLay(sheet, col, wdTake(px, paper, g, 0.7));
  // the heat bleaches the land and sea, but the glass keeps its blue (it is the new thing)
  vec3 outc = mix(wdFinish(col, sheet, px, 7.0), wdFinishH(col, sheet, px, 7.0, 0.25), isGlass * (1.0 - onRoad) * (1.0 - onSea));
  float key = max(max(max(dike * (1.0 - onRoad) * (1.0 - onCourt) * (1.0 - onSea), roadKey), shoreKey), courtKey) * step(0.001, uKeyPass);
  outc = mix(outc, mix(uKey, vec3(0.2, 0.18, 0.16), uInkOver), key * (1.0 - far * 0.4) * (1.0 - aFar * 0.7));
  gl_FragColor = vec4(wdToHDR(outc), 1.0);
}`;

function shaderMat(frag: string, extra: Record<string, THREE.IUniform>, o: { transparent?: boolean; side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: frag,
    uniforms: { ...COMMON_UNIFORMS(), ...extra },
    transparent: !!o.transparent,
    depthWrite: !o.transparent,
    side: o.side ?? THREE.FrontSide,
    extensions: { derivatives: true } as never,
  });
}

// ───────────────────────────────────────────────────────────── the swallow

/**
 * A barn swallow in profile, facing +x, standing on its perch point (0, 0); about 0.36 long with its tail
 * streamers, 0.2 tall: glossy Prussian-black back and long crossed wings, a rust forehead and throat, a dark
 * breast band, a cream belly, the deep forked tail. One silhouette: the head's keyline is an open arc that
 * runs into the back's, so no line crosses the bird.
 */
function buildBird(seed: number, mats: { back: THREE.Material; throat: THREE.Material; belly: THREE.Material; key: THREE.Material; eye: THREE.Material; ink: THREE.Material; glint: THREE.Material }) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const key = { width: 0.0066, pressure: 0.35, taper: [0.06, 0.1] as [number, number], material: mats.key, seed };
  const z = (m: THREE.Object3D, d: number) => ((m.position.z = d), m);
  const mesh = (pts: THREE.Vector2[], mat: THREE.Material, d = 0) => z(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 8), mat), d);
  // tail streamers (behind everything): two long, thin, forked blades
  const streamer = (tip: THREE.Vector2, base: THREE.Vector2, w: number) => {
    const d = tip.clone().sub(base);
    const n = new THREE.Vector2(-d.y, d.x).normalize().multiplyScalar(w);
    return [base.clone().add(n), base.clone().lerp(tip, 0.55).add(n.clone().multiplyScalar(0.45)), tip, base.clone().lerp(tip, 0.55).sub(n.clone().multiplyScalar(0.35)), base.clone().sub(n)];
  };
  const tA = streamer(V(-0.34, -0.012), V(-0.115, 0.07), 0.011);
  const tB = streamer(V(-0.31, -0.055), V(-0.115, 0.06), 0.011);
  const ta = new THREE.Group();
  ta.add(mesh(tA, mats.back, -0.003), keyLine(tA.map((p) => new THREE.Vector3(p.x, p.y, -0.0025)), { ...key, closed: true, smooth: false, taper: [0, 0] }));
  const tb = new THREE.Group();
  tb.add(mesh(tB, mats.back, -0.004), keyLine(tB.map((p) => new THREE.Vector3(p.x, p.y, -0.0035)), { ...key, closed: true, smooth: false, taper: [0, 0] }));
  g.add(ta, tb);
  // body (closed for the fill) and its keyline (open: it stops where the head covers it)
  const body = [V(0.07, 0.142), V(0.036, 0.152), V(-0.02, 0.15), V(-0.08, 0.124), V(-0.128, 0.086), V(-0.12, 0.058), V(-0.062, 0.031), V(0.0, 0.025), V(0.05, 0.044), V(0.084, 0.079), V(0.092, 0.11)];
  g.add(mesh(body, mats.back, 0));
  g.add(keyLine(body.slice(1, body.length).map((p) => new THREE.Vector3(p.x, p.y, 0.0004)), { ...key }));
  // the cream belly with its dark breast band above
  const belly = [V(0.086, 0.088), V(0.072, 0.064), V(0.035, 0.036), V(-0.03, 0.028), V(-0.09, 0.04), V(-0.06, 0.058), V(0.0, 0.068), V(0.05, 0.08), V(0.075, 0.094)];
  g.add(mesh(belly, mats.belly, 0.001));
  // the head pivots at the neck for singing (tilts up, the beak opens)
  const head = new THREE.Group();
  head.position.set(0.062, 0.128, 0.0015);
  const hp = ellipse(0.041, 0.037, 36, 0.018, 0.018);
  head.add(mesh(hp, mats.back, 0));
  const arc: THREE.Vector3[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = ((205 - (i / 30) * 270) * Math.PI) / 180;
    arc.push(new THREE.Vector3(0.018 + Math.cos(a) * 0.041, 0.018 + Math.sin(a) * 0.037, 0.0012));
  }
  head.add(keyLine(arc, { ...key, taper: [0.25, 0.2] }));
  // rust forehead and throat
  head.add(mesh([V(0.047, 0.036), V(0.059, 0.026), V(0.06, 0.015), V(0.05, 0.022)], mats.throat, 0.0008));
  head.add(mesh([V(0.03, -0.017), V(0.058, 0.0), V(0.06, 0.012), V(0.04, 0.01), V(0.012, -0.012)], mats.throat, 0.0008));
  // the eye, with a paper glint
  const eye = mesh(circle(0.0078, 14, 0.033, 0.026), mats.eye, 0.002);
  const glint = mesh(circle(0.0024, 8, 0.0355, 0.0285), mats.glint, 0.0025);
  head.add(eye, glint);
  // beak: upper fixed, lower hinged
  head.add(mesh([V(0.057, 0.024), V(0.094, 0.016), V(0.059, 0.011)], mats.ink, 0.002));
  const lowerG = new THREE.Group();
  lowerG.position.set(0.058, 0.012, 0.002);
  lowerG.add(mesh([V(0, 0), V(0.032, 0.003), V(0.002, -0.007)], mats.ink, 0));
  head.add(lowerG);
  g.add(head);
  // the long wing crossing over the tail
  const wing = [V(0.045, 0.138), V(-0.02, 0.143), V(-0.1, 0.112), V(-0.19, 0.062), V(-0.255, 0.028), V(-0.17, 0.052), V(-0.07, 0.083), V(0.015, 0.103)];
  const wg = new THREE.Group();
  wg.add(mesh(wing, mats.back, 0.0025), keyLine(wing.map((p) => new THREE.Vector3(p.x, p.y, 0.003)), { ...key, closed: true }));
  // two flight-feather lines
  wg.add(keyLine([V(-0.03, 0.118), V(-0.12, 0.085), V(-0.2, 0.05)].map((p) => new THREE.Vector3(p.x, p.y, 0.0032)), { ...key, width: 0.0035, taper: [0.2, 0.6] }));
  g.add(wg);
  // feet gripping the wire
  g.add(keyLine([V(-0.002, 0.03), V(0.004, 0.0)], { ...key, width: 0.0075, taper: [0, 0] }));
  g.add(keyLine([V(0.024, 0.034), V(0.03, 0.0)], { ...key, width: 0.0075, taper: [0, 0] }));
  return { group: g, head, lower: lowerG, wing: wg, tail: [ta, tb] };
}

/**
 * A pine in the Tokaido manner: a leaning, tapering trunk and three or four flat pads of needles with
 * scalloped undersides, Prussian-green with a lighter top (bokashi). Height h, base at (0, 0).
 */
function buildPine(h: number, seed: number, mats: { trunk: THREE.Material; pad: THREE.Material; key: THREE.Material }) {
  const g = new THREE.Group();
  const R = rng(seed * 97 + 5);
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const lean = (R() - 0.5) * 0.5 * h;
  const key = { width: h * 0.012, pressure: 0.35, taper: [0.05, 0.05] as [number, number], material: mats.key, seed };
  // the trunk: a curve with a little S, tapering
  const spine: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    spine.push(V(lean * u * u + Math.sin(u * Math.PI * 1.3 + seed) * h * 0.04, u * h * 0.88));
  }
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  spine.forEach((p, i) => {
    const u = i / 12;
    const w = h * (0.045 - 0.028 * u);
    left.push(V(p.x - w, p.y));
    right.push(V(p.x + w, p.y));
  });
  const trunk = [...left, ...right.reverse()];
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(trunk), 2), mats.trunk));
  g.add(keyLine(trunk.map((p) => new THREE.Vector3(p.x, p.y, 0.001)), { ...key, closed: true, smooth: false }));
  // the pads of needles
  const tiers = 3 + Math.floor(R() * 2);
  for (let k = 0; k < tiers; k++) {
    const u = 0.55 + (k / tiers) * 0.45;
    const sp = spine[Math.min(12, Math.round(u * 12))];
    const w = h * (0.32 + 0.22 * Math.sin((k / Math.max(1, tiers - 1)) * Math.PI * 0.8 + 0.3)) * (0.85 + R() * 0.3);
    const hh = h * (0.09 + R() * 0.03);
    const cx = sp.x + (R() - 0.5) * h * 0.15;
    const cy = sp.y + hh * 0.2;
    const pts: THREE.Vector2[] = [];
    const n = 9;
    // top: a flat dome
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (1 - i / 16);
      pts.push(V(cx + Math.cos(a) * w * 0.5, cy + Math.sin(a) * hh * 0.7));
    }
    // underside: scallops, right to left
    for (let i = 0; i < n; i++) {
      const x0 = cx + w * 0.5 - (i / n) * w;
      const x1 = cx + w * 0.5 - ((i + 1) / n) * w;
      for (let j = 1; j <= 4; j++) {
        const t = j / 4;
        pts.push(V(x0 + (x1 - x0) * t, cy - Math.sin(t * Math.PI) * hh * 0.35 - hh * 0.05));
      }
    }
    const pad = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 4), mats.pad);
    pad.position.z = 0.002 + k * 0.001;
    g.add(pad);
    g.add(keyLine(pts.map((p) => new THREE.Vector3(p.x, p.y, 0.0025 + k * 0.001)), { ...key, closed: true, smooth: false, taper: [0, 0] }));
  }
  return g;
}

/** a small sailing boat: a dark hull, a mast, a square washi sail with its seams */
function buildBoat(mats: { hull: THREE.Material; sail: THREE.Material; key: THREE.Material }, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const key = { width: 0.12, pressure: 0.3, taper: [0, 0] as [number, number], material: mats.key, seed, smooth: false };
  const hull = [V(-3.2, 0.9), V(3.4, 0.9), V(2.6, 0), V(-2.4, 0)];
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(hull), 1), mats.hull));
  g.add(keyLine(hull.map((p) => new THREE.Vector3(p.x, p.y, 0.01)), { ...key, closed: true }));
  const sail = [V(-1.9, 1.5), V(1.9, 1.5), V(2.1, 6.4), V(-1.7, 6.4)];
  const sm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(sail), 1), mats.sail);
  sm.position.z = -0.01;
  g.add(sm);
  g.add(keyLine(sail.map((p) => new THREE.Vector3(p.x, p.y, 0.0)), { ...key, closed: true }));
  for (const x of [-0.95, 0, 0.95]) g.add(keyLine([V(x, 1.5), V(x + 0.1, 6.4)].map((p) => new THREE.Vector3(p.x, p.y, 0.0)), { ...key, width: 0.06 }));
  g.add(keyLine([V(0.05, 0.9), V(0.1, 7.2)].map((p) => new THREE.Vector3(p.x, p.y, 0.005)), { ...key, width: 0.14 }));
  return g;
}

/** a tuft of grass blades for the foreground (green keyblock strokes) */
function buildTuft(h: number, seed: number, mat: THREE.Material) {
  const g = new THREE.Group();
  const R = rng(seed * 31 + 7);
  const n = 4 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const lean = (R() - 0.5) * 1.4;
    const hh = h * (0.55 + R() * 0.6);
    const x0 = (R() - 0.5) * h * 0.25;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      pts.push(new THREE.Vector3(x0 + Math.sin(lean) * hh * u * u * 0.8, u * hh * Math.cos(lean * 0.5), 0));
    }
    g.add(keyLine(pts, { width: h * 0.075, taper: [0.0, 0.85], tip: 0.05, pressure: 0.2, material: mat, seed: seed * 10 + i }));
  }
  return g;
}

/** a tiny printed eighth note (the birds' song) */
function buildNote(mat: THREE.Material) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ellipse(0.024, 0.017, 16)), 2), mat);
  head.rotation.z = 0.4;
  const stem = new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.075), mat);
  stem.position.set(0.02, 0.037, 0);
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0.017, 0.075), new THREE.Vector2(0.05, 0.045), new THREE.Vector2(0.045, 0.035), new THREE.Vector2(0.023, 0.058)]), 1), mat);
  g.add(head, stem, flag);
  return g;
}

/**
 * The fusion plants (from View 3 on; v3 OUT raises them one per word, "Fusion power like the sun's"): each a tokamak
 * drawn as a woodblock specimen (sweep 7: the r1-r6 plants were a flat striped ellipse with a hole and a blue ring on a
 * trapezoid, the plainest thing in the view). The ring is a real torus projected from a print's high viewpoint (`k`),
 * so its outline, the lens of the bore, the near tube's top edge and every field coil follow the form: the coils
 * wrap the tube as dark bands, cut off where the tube turns away or the near side hides them; ports between the
 * coils and the bore glow machine blue (the plasma's light: machine light ignores the heat); the central column
 * rises through the bore; the ring stands on a ribbed drum on a hall with windows and a vermilion door. Three
 * hand-cut heat lines print over each ring once the heat climbs past `shimmer.from` (v3: on "heat's"), the heat the
 * gauges count. Units are the plant's own (the hill's scale multiplies); the ridge crosses at y 1.4.
 */
export const TOKAMAK = {
  R: 3.5, // the ring's radius
  r: 1.2, // the tube's radius
  k: 0.5, // sin of the view's elevation (0.5 = 30°: the bore shows as a lens)
  cy: 3.3, // the ring's centre
  coils: 16, // field coils round the ring
  coilW: 0.24, // a coil band's width
  coilPhase: 0.5, // in coil spacings: no coil dead centre, a port there instead
  port: { th: 0.36, rx: 0.34, ry: 0.24, min: 0.42 }, // the ports' height on the tube (rad over the outer equator), size, and where (|sin φ| over min)
  column: { w: 0.5, top: 1.35 }, // the central column's half-width; its top over the ring's centre plane (× r)
  hall: { w: 4.6, foot: -2.2, top: -0.45, cornice: 0.25, over: 0.25, windows: 4 },
  drum: { w: 2.7, ribs: [-1.8, -0.9, 0.9, 1.8] },
  shimmer: { from: 0.42, to: 0.49, lines: 3, lift: 0.55, gap: 0.72, half: 2.7, narrow: 0.55, amp: 0.15, waves: 2.5, sway: 0.16 },
};

type TokamakMats = {
  body: THREE.Material;
  shade: THREE.Material;
  coil: THREE.Material;
  bore: THREE.Material;
  port: THREE.Material;
  column: THREE.Material;
  drum: THREE.Material;
  hall: THREE.Material;
  window: THREE.Material;
  door: THREE.Material;
  key: THREE.Material;
  shine: THREE.Material;
  cap: THREE.Material;
  heat: THREE.Material;
};

function buildTokamak(mats: TokamakMats, seed: number) {
  const g = new THREE.Group();
  const { R, r, k, cy, coils, coilW, coilPhase, port, column, hall, drum, shimmer } = TOKAMAK;
  const c = Math.sqrt(1 - k * k);
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const TAU = Math.PI * 2;
  // a point on the torus (θ round the tube from the outer equator, up; φ round the ring, the far side at +π/2)
  const P = (th: number, ph: number) => {
    const rr = R + r * Math.cos(th);
    return V(rr * Math.cos(ph), cy + r * c * Math.sin(th) + rr * k * Math.sin(ph));
  };
  const facing = (th: number, ph: number) => k * Math.sin(th) - c * Math.cos(th) * Math.sin(ph);
  const thO = (ph: number) => Math.atan2(c * Math.sin(ph), k); // the outer contour; + π is the inner one
  const N = 144;
  const outer = Array.from({ length: N }, (_, i) => P(thO((i / N) * TAU), (i / N) * TAU));
  // the near tube's top edge, left to right (φ π → 2π)
  const nearTop = Array.from({ length: N / 2 + 1 }, (_, i) => {
    const ph = Math.PI + (i / (N / 2)) * Math.PI;
    return P(thO(ph) + Math.PI, ph);
  });
  // the near tube's upper envelope: anything of the far half under it is hidden
  const BINS = 240;
  const env = new Array(BINS).fill(-1e9);
  const xb = (x: number) => Math.round(((x + R + r) / (2 * (R + r))) * (BINS - 1));
  for (let i = 0; i <= 160; i++)
    for (let j = 0; j < 96; j++) {
      const ph = Math.PI + (i / 160) * Math.PI;
      const th = (j / 96) * TAU;
      if (facing(th, ph) < 0) continue;
      const q = P(th, ph);
      const b = xb(q.x);
      if (b >= 0 && b < BINS) env[b] = Math.max(env[b], q.y);
    }
  const hidden = (q: THREE.Vector2) => {
    const b = xb(q.x);
    return b >= 0 && b < BINS && q.y < env[b] - 0.01;
  };
  // the bore: the lens between the near tube's top edge and its mirror (the far tube's under edge)
  const lensLo = nearTop.filter((q) => q.y < cy);
  const lensHi = lensLo.map((q) => V(q.x, 2 * cy - q.y)).reverse();
  const lens = [...lensLo, ...lensHi];
  const lensY = (x: number) => {
    for (let i = 0; i < lensLo.length - 1; i++) {
      const a = lensLo[i];
      const b = lensLo[i + 1];
      if ((x - a.x) * (x - b.x) <= 0) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
    }
    return cy;
  };
  const mesh = (pts: THREE.Vector2[], m: THREE.Material, z: number, holes: THREE.Vector2[][] = []) => {
    const s = new THREE.Shape(pts);
    for (const h of holes) s.holes.push(new THREE.Path(h.slice().reverse()));
    const me = new THREE.Mesh(new THREE.ShapeGeometry(s, 4), m);
    me.position.z = z;
    g.add(me);
    return me;
  };
  const line = (pts: THREE.Vector2[], z: number, o: Partial<Parameters<typeof keyLine>[1]> = {}) => {
    if (pts.length < 2) return;
    g.add(keyLine(pts.map((q) => new THREE.Vector3(q.x, q.y, z)), { width: 0.16, taper: [0, 0], pressure: 0.25, material: mats.key, seed: seed + g.children.length, ...o }));
  };

  // ── the hall (the ring's building), then the drum it stands on
  const hw = hall.w;
  const ho = hw + hall.over;
  const hallPts = [V(-hw, hall.foot), V(hw, hall.foot), V(hw, hall.top), V(ho, hall.top), V(ho, hall.top + hall.cornice), V(-ho, hall.top + hall.cornice), V(-ho, hall.top), V(-hw, hall.top)];
  mesh(hallPts, mats.hall, 0);
  line(hallPts, 0.012, { closed: true, smooth: false, width: 0.18 });
  line([V(-hw, hall.top), V(hw, hall.top)], 0.012, { smooth: false, width: 0.1 });
  const wy0 = hall.foot + 0.95;
  const wy1 = hall.top - 0.4;
  for (let i = 0; i < hall.windows; i++)
    for (const s of [-1, 1]) {
      const x = s * (1.25 + i * 0.8);
      mesh([V(x - 0.15, wy0), V(x + 0.15, wy0), V(x + 0.15, wy1), V(x - 0.15, wy1)], mats.window, 0.008);
    }
  const door = [V(-0.42, hall.foot), V(0.42, hall.foot), V(0.42, hall.foot + 1.05), V(0, hall.foot + 1.3), V(-0.42, hall.foot + 1.05)];
  mesh(door, mats.door, 0.008);
  line(door, 0.012, { closed: true, smooth: false, width: 0.1 });
  // the drum: its top is under the ring; ribs up its face. Its lines stop at the ring's under edge (a hidden line
  // shows on the night and black prints, where the fills go under the ink)
  const dBot = hall.top + hall.cornice;
  const outerLo = outer.slice(N / 2, N); // φ π → 2π: the ring's under edge, left to right
  const under = (x: number) => {
    for (let i = 0; i < outerLo.length - 1; i++) {
      const a = outerLo[i];
      const b = outerLo[i + 1];
      if ((x - a.x) * (x - b.x) <= 0) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1) + 0.05;
    }
    return cy;
  };
  mesh([V(-drum.w, dBot), V(drum.w, dBot), V(drum.w, cy), V(-drum.w, cy)], mats.drum, 0.014);
  for (const x of [-drum.w, drum.w]) line([V(x, dBot), V(x, under(x))], 0.016, { smooth: false, width: 0.16 });
  for (const x of drum.ribs) line([V(x, dBot), V(x, under(x))], 0.016, { smooth: false, width: 0.08 });

  // ── the ring: body (lit from above), the lower front in shade, the bore's glow, the column
  mesh(outer, mats.body, 0.02, [lens]);
  const equator = Array.from({ length: N / 2 + 1 }, (_, i) => P(0, Math.PI + (i / (N / 2)) * Math.PI));
  const lower = Array.from({ length: N / 2 + 1 }, (_, i) => {
    const ph = TAU - (i / (N / 2)) * Math.PI;
    return P(thO(ph), ph);
  });
  mesh([...equator, ...lower], mats.shade, 0.022);
  mesh(lens, mats.bore, 0.018);
  // the central column: from behind the near tube up through the bore, its cap over the bore's far edge
  const cw = column.w;
  const capY = cy + r * c * column.top;
  const capFar = Array.from({ length: 23 }, (_, i) => V(cw * Math.cos(((i + 1) / 24) * Math.PI), capY + cw * k * Math.sin(((i + 1) / 24) * Math.PI)));
  const colLo = Array.from({ length: 9 }, (_, i) => {
    const x = -cw + (i / 8) * 2 * cw;
    return V(x, lensY(x));
  });
  mesh([...colLo, V(cw, capY), ...capFar, V(-cw, capY)], mats.column, 0.03);
  const capDisc = Array.from({ length: 32 }, (_, i) => V(cw * Math.cos((i / 32) * TAU), capY + cw * k * Math.sin((i / 32) * TAU)));
  mesh(capDisc, mats.cap, 0.031);
  line(capDisc, 0.034, { closed: true, width: 0.1 });
  line([V(-cw, colLo[0].y), V(-cw, capY)], 0.034, { smooth: false, width: 0.12 });
  line([V(cw, colLo[8].y), V(cw, capY)], 0.034, { smooth: false, width: 0.12 });

  // ── the field coils: dark bands round the tube, cut where the tube turns away or the near side hides them
  const TH = 120;
  for (let j = 0; j < coils; j++) {
    const ph = ((j + coilPhase) / coils) * TAU;
    const far = Math.sin(ph) > 0;
    const vis = (th: number) => facing(th, ph) > 0.015 && !(far && hidden(P(th, ph)));
    let start = 0;
    while (start < TH && vis((start / TH) * TAU)) start++;
    if (start >= TH) continue;
    let run: THREE.Vector2[] = [];
    const flush = () => {
      if (run.length > 2) line(run, far ? 0.024 : 0.04, { material: mats.coil, width: coilW, pressure: 0.15 });
      run = [];
    };
    for (let s = 1; s <= TH; s++) {
      const th = ((start + s) / TH) * TAU;
      if (vis(th)) run.push(P(th, ph));
      else flush();
    }
    flush();
  }
  // ports between the coils on the near side, glowing
  for (let j = 0; j < coils; j++) {
    const ph = ((j + coilPhase + 0.5) / coils) * TAU;
    const s = -Math.sin(ph);
    if (s < port.min) continue;
    const q = P(port.th, ph);
    const e = Array.from({ length: 20 }, (_, i) => V(q.x + port.rx * s * Math.cos((i / 20) * TAU), q.y + port.ry * Math.sin((i / 20) * TAU)));
    mesh(e, mats.port, 0.042);
    line(e, 0.046, { closed: true, width: 0.08 });
  }
  // the light along the near tube's crest and the far tube's (a pale line, printed with the ring's block)
  const crest = (ph0: number, ph1: number, th: number) => Array.from({ length: 41 }, (_, i) => P(th, ph0 + ((ph1 - ph0) * i) / 40));
  line(crest(Math.PI + 0.45, TAU - 0.45, 1.05), 0.032, { material: mats.shine, width: 0.13, taper: [0.3, 0.3], pressure: 0.3 });
  line(crest(0.5, Math.PI - 0.5, 1.2).filter((q) => !hidden(q)), 0.023, { material: mats.shine, width: 0.09, taper: [0.3, 0.3], pressure: 0.3 });
  // key lines: the outline, the near tube's top edge (over the far side's inner face), the bore's far edge
  line(outer, 0.05, { closed: true, width: 0.2 });
  line(nearTop, 0.05, { width: 0.16 });
  line(lensHi, 0.05, { width: 0.13 });

  // ── the heat: three hand-cut wavy lines over the ring
  const heat: THREE.Mesh[] = [];
  const y0 = cy + k * R + r + shimmer.lift;
  for (let i = 0; i < shimmer.lines; i++) {
    const half = shimmer.half - i * shimmer.narrow;
    const pts = Array.from({ length: 33 }, (_, n) => {
      const u = n / 32;
      return new THREE.Vector3(-half + 2 * half * u, y0 + i * shimmer.gap + shimmer.amp * Math.sin(u * shimmer.waves * TAU + i * 1.9 + seed), 0.05);
    });
    const m = keyLine(pts, { width: 0.13, taper: [0.3, 0.3], pressure: 0.35, material: mats.heat, seed: seed * 7 + i });
    g.add(m);
    heat.push(m);
  }
  return { group: g, heat };
}

// ───────────────────────────────────────────────────────────── the View

type Block = 'key' | 'sky' | 'sun' | 'hills' | 'sea' | 'field' | 'road' | 'factory' | 'clouds' | 'birds' | 'poles' | 'androids';
/** the key block's parts, printed separately in the intro: keyWire, keyPoles, keyBirds, keyLand (the rest) */
export type PassBlock = Block | 'keyWire' | 'keyPoles' | 'keyBirds' | 'keyLand';

export class View {
  readonly group = new THREE.Group();
  private R = rng(1212);
  private sky: THREE.ShaderMaterial;
  private sunMat: THREE.ShaderMaterial;
  private sun: THREE.Mesh;
  private hills: THREE.ShaderMaterial[] = [];
  private ground: THREE.ShaderMaterial;
  /** every print material, by block (for passes, heat and ink) */
  private blocks: Record<Block, THREE.ShaderMaterial[]> = { key: [], sky: [], sun: [], hills: [], sea: [], field: [], road: [], factory: [], clouds: [], birds: [], poles: [], androids: [] };
  private all: THREE.ShaderMaterial[] = [];
  private keys: THREE.ShaderMaterial[] = [];
  private keyParts: Record<'keyWire' | 'keyPoles' | 'keyBirds' | 'keyLand', THREE.ShaderMaterial[]> = { keyWire: [], keyPoles: [], keyBirds: [], keyLand: [] };
  private wireCurves: THREE.Vector3[][] = [];
  private birds: { group: THREE.Group; head: THREE.Group; lower: THREE.Group; wing: THREE.Group; tail: THREE.Group[]; u: number; facing: number }[] = [];
  private notes: THREE.Group[][] = [];
  private noteMat: PrintMaterial;
  private folk!: RoadFolk;
  private estate!: Estate;
  private hallBodies: THREE.Object3D[] = [];
  private doorGrass: THREE.Group[] = [];
  private halls: THREE.Group[] = [];
  private reactor: THREE.Group;
  private facKey!: THREE.ShaderMaterial;
  private glowWin!: THREE.Mesh;
  private glowMat!: THREE.ShaderMaterial;
  private glowParts: THREE.ShaderMaterial[] = [];
  private clumsyFills: THREE.ShaderMaterial[] = [];
  private clumsyKey!: THREE.ShaderMaterial;
  private clumsyGroup!: THREE.Group;
  private glowRoom!: THREE.Group;
  private spillMat!: THREE.ShaderMaterial;
  private spill!: THREE.Mesh;
  private fusions: THREE.Group[] = [];
  /** the heat lines over the fusion plants (`TOKAMAK.shimmer`) */
  private heatLines: { mesh: THREE.Mesh; phase: number }[] = [];
  private heatMat?: THREE.ShaderMaterial;
  private smoke: { mesh: THREE.Group; mats: THREE.ShaderMaterial[]; chimney: THREE.Vector3; phase: number }[] = [];
  private clouds: { mesh: THREE.Group; x0: number; speed: number }[] = [];
  private pushBar: THREE.Group | null = null;
  private pushBarMats: THREE.ShaderMaterial[] = [];
  private hillMeshes: THREE.Mesh[] = [];
  /** PUSH_PRINT's hill programs (HILL_FRAG_PUSH), one per hill, sharing that hill's uniforms */
  private hillsPush: THREE.ShaderMaterial[] = [];
  private steams: { mesh: THREE.Group; mats: THREE.ShaderMaterial[]; x: number; z: number; phase: number }[] = [];
  private pines: { mesh: THREE.Group; cut: number }[] = [];
  private grassMat?: THREE.ShaderMaterial;
  /** machine light (the bores, the lit window): the heat never bleaches it */
  private machineLight: THREE.ShaderMaterial[] = [];
  private boats: { mesh: THREE.Group; x: number; z: number; phase: number }[] = [];
  private tufts: { mesh: THREE.Group; phase: number }[] = [];
  private crests: { mesh: THREE.Mesh; phase: number; x: number; z: number }[] = [];
  private headW = Array.from({ length: BIRDS }, () => new THREE.Vector3());
  private feetW = Array.from({ length: BIRDS }, () => new THREE.Vector3());
  private sunW = new THREE.Vector3();

  constructor() {
    const keyMat = (block: Block, o: Parameters<typeof keyMaterial>[0] = {}) => {
      const m = keyMaterial(o);
      this.keys.push(m);
      this.blocks.key.push(m);
      this.all.push(m);
      this.keyParts[block === 'key' ? 'keyWire' : block === 'birds' ? 'keyBirds' : 'keyLand'].push(m);
      return m;
    };
    // a line printed with a COLOUR block (green grass, white crests), not the key: it prints with that block's pass
    const colourLine = (block: Block, o: Parameters<typeof keyMaterial>[0] = {}) => {
      const m = keyMaterial(o);
      this.blocks[block].push(m);
      this.all.push(m);
      return m;
    };
    const hull = (mesh: THREE.Mesh, o: Parameters<typeof outline>[1]) => {
      const h = outline(mesh, o);
      this.keyParts.keyPoles.push(h.material as THREE.ShaderMaterial);
      return h;
    };
    const fill = (block: Block, o: FillOpts) => {
      const m = fillMaterial(o);
      this.blocks[block].push(m);
      this.all.push(m);
      return m;
    };
    const reg = (block: Block, m: THREE.ShaderMaterial) => {
      this.blocks[block].push(m);
      this.all.push(m);
      return m;
    };

    // ── sky: one big plane far behind everything
    this.sky = reg(
      'sky',
      shaderMat(SKY_FRAG, {
        uTop: { value: disp(WD.prussian) },
        uMid: { value: disp(PIGMENT.sky) },
        uLow: { value: disp('#EFE3CF') },
        uHorizon: { value: disp(PIGMENT.dawn) },
        uDim: { value: 0 },
        uLowWipe: { value: 0 },
        uHorizonY: { value: HORIZON_Y },
        uTopY: { value: 118 },
      }),
    );
    const skyM = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), this.sky);
    skyM.position.set(0, 300, SKY_Z);
    this.group.add(skyM);

    // ── the sun (disc + halo + swarm on one quad)
    this.sunMat = reg(
      'sun',
      shaderMat(SUN_FRAG, { uSun: { value: disp(WD.vermilion) }, uHalo: { value: disp(WD.rose) }, uDim: { value: 0 }, uR: { value: 19 } }, { transparent: true }),
    );
    this.sun = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), this.sunMat);
    this.group.add(this.sun);

    // ── banded clouds (paper-white with a rose bokashi underneath, embossed)
    const cloudKey = keyMat('clouds', { rough: 0.25, voids: 0.2 });
    const R = this.R;
    const CL = [
      { x: -80, y: 78, z: -235, w: 100, h: 8.5 },
      { x: 40, y: 98, z: -250, w: 130, h: 9.5 },
      { x: 100, y: 46, z: -225, w: 74, h: 6.5 },
      { x: -26, y: 34, z: -215, w: 60, h: 5.2 },
      { x: -140, y: 40, z: -240, w: 80, h: 6 },
    ];
    CL.forEach((c, i) => {
      const pts = cloudBand(c.w, c.h, { seed: i * 1.7 + 0.3 });
      const m = fill('clouds', { ink: '#F8F1E2', ink2: '#E9C3AE', bokashi: { axis: 'y', from: -c.h * 0.55, to: -c.h * 0.05, wobble: 0.5, pow: 0.8 }, grain: 0.15, emboss: 1, embossScale: 3 / c.h, seed: 40 + i });
      const s = printShape(pts, { fill: false, fillMaterial: m, key: { width: c.h * 0.05, pressure: 0.3, taper: [0, 0], material: cloudKey, seed: i } });
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 12), m);
      s.add(fm);
      s.position.set(c.x, c.y, c.z);
      this.group.add(s);
      this.clouds.push({ mesh: s, x0: c.x, speed: 0.4 + R() * 0.5 });
    });

    // ── hills: far (blue) and near (blue-green), with bokashi down from the ridge
    const HL = [
      { z: -250, seed: 1.3, amp: 36, base: -5, ridge: '#4E6F8F', baseC: '#B9C6CF', mist: 0.8, x: -100, w: 380 },
      { z: -175, seed: 4.1, amp: 24, base: -3, ridge: '#3F6B5A', baseC: '#9FB49A', mist: 0.6, x: -110, w: 260 },
    ];
    HL.forEach((h) => {
      const m = reg(
        'hills',
        shaderMat(HILL_FRAG, {
          uRidge: { value: disp(h.ridge) },
          uBase: { value: disp(h.baseC) },
          uKey: { value: disp(WD.sumi) },
          uMach: { value: disp('#B7C3CC') },
          uSeed: { value: h.seed },
          uAmp: { value: h.amp },
          uBaseY: { value: h.base },
          uMachines: { value: 0 },
          uMist: { value: h.mist },
          uX0: { value: h.x - h.w / 2 },
          uX1: { value: h.x + h.w / 2 },
        }),
      );
      this.hills.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.amp * 2.4), m);
      this.hillMeshes.push(mesh);
      mesh.position.set(h.x, h.amp * 0.6, h.z);
      this.group.add(mesh);
    });

    // ── ground: field parcels, the road, the sea
    this.ground = reg(
      'field',
      shaderMat(GROUND_FRAG, {
        uLeaf: { value: disp(WD.leaf) },
        uLeafPale: { value: disp(PIGMENT.leafPale) },
        uEarth: { value: disp(PIGMENT.earth) },
        uRoad: { value: disp(PIGMENT.road) },
        uSea: { value: disp('#2E5584') },
        uSeaDeep: { value: disp(WD.prussian) },
        uKey: { value: disp(WD.sumi) },
        uGlass: { value: disp('#1E3558') },
        uGlassPale: { value: disp('#8FA8C8') },
        uLot: { value: disp('#B9AE98') },
        uField: { value: 0.86 },
        uGlassAmt: { value: 0 },
        uRoadPts: { value: ROAD_POINTS.map(([x, z, on, w]) => new THREE.Vector4(x, z, on, w)) },
        uShoreX: { value: SHORE.x },
        uShoreZ: { value: SHORE.z },
        uShoreK: { value: SHORE.k },
        uFactZ: { value: FACTORY.z },
        uFactX: { value: FACTORY.x },
        uAerial: AERIAL_U,
      }),
    );
    const groundM = new THREE.Mesh(new THREE.PlaneGeometry(1200, SKY_Z * -1 + 30, 1, 1), this.ground);
    groundM.rotation.x = -Math.PI / 2;
    groundM.position.set(0, 0, (16 + SKY_Z) / 2);
    this.group.add(groundM);

    // ── the factory: sawtooth halls, chimneys, smoke (flat blocks on the horizon)
    const facKey = keyMat('factory', { rough: 0.3 });
    this.facKey = facKey;
    const wall = fill('factory', { ink: PIGMENT.stone, ink2: '#8E8371', bokashi: { axis: 'y', from: 0, to: 6 }, grain: 0.4, seed: 60 });
    const roof = fill('factory', { ink: '#5B5A66', grain: 0.5, seed: 61 });
    const win = fill('factory', { ink: '#2B2A2E', grain: 0.1, seed: 62 });
    const HW = HALL_WINDOW;
    // the halls' walls: clapboard printed with a second, finer block (it fades to the wall's tone at a distance)
    const hallWallOpts: FillOpts = { ink: PIGMENT.stone, ink2: '#8E8371', bokashi: { axis: 'y', from: 0, to: 6 }, grain: 0.4, seed: 60, pattern: 'lines', patternScale: HW.boards.rows, patternWidth: HW.boards.width, patternAmt: HW.boards.amt, patternInk: HW.boards.ink };
    const hallWall = fill('factory', hallWallOpts);
    // WORKS_PRINT: the same block cut by hand, with the eaves' shadow block (one material a hall: its roofline is its own)
    const hallWallOf = (w: number, hh: number, teeth: number, k: number, noSill: [number, number]) => {
      if (!WORKS_PRINT.on) return hallWall;
      const base = fillMaterial(hallWallOpts);
      const m = new THREE.ShaderMaterial({
        vertexShader: PRINT_VERT,
        fragmentShader: HALL_FRAG,
        uniforms: {
          ...base.uniforms,
          uHall: { value: new THREE.Vector4(w, hh, teeth, k) },
          uNoSill: { value: new THREE.Vector2(...noSill) },
          uShadeTone: { value: new THREE.Vector3(...WORKS_PRINT.eave.tone) },
        },
        extensions: { derivatives: true } as never,
      });
      return reg('factory', m);
    };
    const sillMat = fill('factory', { ink: '#7A705F', ink2: '#9A8F7B', bokashi: { axis: 'y', from: -0.04, to: 0.04 }, grain: 0.3, seed: 64 });
    const V = (x: number, y: number) => new THREE.Vector2(x, y);
    const HALLS = 8;
    for (let k = 0; k < HALLS; k++) {
      const hg = new THREE.Group();
      const w = 7 + (k % 3);
      const hh = 3.2 + (k % 2) * 0.8;
      // sawtooth roof teeth
      const teeth = 3;
      const pts = [V(0, 0), V(w, 0), V(w, hh)];
      for (let i = teeth; i > 0; i--) {
        const x1 = (i / teeth) * w;
        const x0 = ((i - 1) / teeth) * w;
        pts.push(V(x1 - 0.15 * w / teeth, hh + 1.3), V(x0, hh));
      }
      const body = printShape(pts, { fill: false, key: { width: 0.15, pressure: 0.25, taper: [0, 0], material: facKey, seed: k } });
      const wallShape = new THREE.Shape(pts);
      // the first hall has the works' door in it, a real opening (its leaf runs back over the next windows to the right)
      const hallX = k === 0 ? FACTORY.x - 4 : 0;
      if (k === 0) {
        const dx = DOOR.x - hallX;
        const hole = new THREE.Path([V(dx - DOOR.w / 2, 0), V(dx - DOOR.w / 2, DOOR.h), V(dx + DOOR.w / 2, DOOR.h), V(dx + DOOR.w / 2, 0)]);
        wallShape.holes.push(hole);
      }
      const noSill: [number, number] = k === 0 ? [DOOR.x - hallX - DOOR.w / 2 - 0.3, DOOR.x - hallX + DOOR.w / 2 + WORKS_DOOR.jamb + DOOR.w + 0.3] : [1e6, 1e6];
      body.add(new THREE.Mesh(new THREE.ShapeGeometry(wallShape, 2), hallWallOf(w, hh, teeth, k, noSill)));
      // roof faces (the sloped tooth faces) in slate
      for (let i = 0; i < teeth; i++) {
        const x0 = (i / teeth) * w;
        const x1 = ((i + 1) / teeth) * w;
        const tooth = [V(x0, hh), V(x1 - 0.15 * w / teeth, hh + 1.3), V(x1 - 0.15 * w / teeth, hh + 1.0), V(x0 + 0.2, hh)];
        const tm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tooth), 1), roof);
        tm.position.z = HALL_Z.roof;
        body.add(tm);
      }
      // a row of windows
      const shapes: THREE.Shape[] = [];
      // (the first hall's door and its run-back leaf stand where these two would be)
      const hasWindow = (i: number) => {
        if (k !== 0) return true;
        const wx = 0.7 + i * 1.1 + hallX;
        return wx < DOOR.x - DOOR.w / 2 - 0.3 || wx > DOOR.x + DOOR.w / 2 + WORKS_DOOR.jamb + DOOR.w + 0.3;
      };
      for (let i = 0; i < Math.floor(w / 1.1); i++) if (hasWindow(i)) shapes.push(new THREE.Shape(rect(0.45, 0.9, 0.7 + i * 1.1, hh * 0.55)));
      const wm = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 1), win);
      wm.position.z = HALL_Z.win;
      body.add(wm);
      // a stone sill under each window and a lintel over it
      const stones: THREE.Shape[] = [];
      for (let i = 0; i < Math.floor(w / 1.1); i++) {
        if (!hasWindow(i)) continue;
        stones.push(new THREE.Shape(rect(HW.sill.w, HW.sill.h, 0.7 + i * 1.1, hh * 0.55 - 0.45 - HW.sill.h / 2)));
        stones.push(new THREE.Shape(rect(HW.lintel.w, HW.lintel.h, 0.7 + i * 1.1, hh * 0.55 + 0.45 + HW.lintel.h / 2)));
      }
      const sm = new THREE.Mesh(new THREE.ShapeGeometry(stones, 1), sillMat);
      sm.position.z = HALL_Z.sill;
      body.add(sm);
      hg.add(body);
      // place: the first halls straddle the road's end; later ones extend left and right
      const side = k % 2 === 0 ? 1 : -1;
      const step = Math.floor((k + 1) / 2);
      const x = FACTORY.x - 4 + side * step * 8.5 - (side < 0 ? w : 0) + (side > 0 && k > 0 ? 0 : 0);
      hg.position.set(x, 0, FACTORY.z - (k % 3) * 2.2);
      this.group.add(hg);
      this.halls.push(hg);
    }
    // ── the works' door: a stone frame round a real opening, a dark room behind it, the leaf run back on its rail
    {
      const WD_ = WORKS_DOOR;
      const dg = new THREE.Group();
      const x0 = DOOR.x - DOOR.w / 2;
      const x1 = DOOR.x + DOOR.w / 2;
      const z = DOOR.z;
      const stone = fill('factory', { ink: '#8F8574', ink2: '#AAA08E', bokashi: { axis: 'y', from: 0, to: DOOR.h + 0.2 }, grain: 0.5, seed: 150 });
      const room = fill('factory', { ink: WD_.room.ink, grain: 0.1, density: 1.6, seed: 151 });
      // the room: black at the back, floor, walls and ceiling printed in the dark block
      const back = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w + 0.4, DOOR.h + 0.2), room);
      back.position.set(DOOR.x, (DOOR.h + 0.2) / 2, z - DOOR.depth);
      dg.add(back);
      for (const sx of [x0, x1]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.depth, DOOR.h + 0.2), room);
        w.rotation.y = sx === x0 ? Math.PI / 2 : -Math.PI / 2;
        w.position.set(sx, (DOOR.h + 0.2) / 2, z - DOOR.depth / 2);
        dg.add(w);
      }
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.depth), room);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(DOOR.x, DOOR.h, z - DOOR.depth / 2);
      dg.add(ceil);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.depth), room);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(DOOR.x, 0.012, z - DOOR.depth / 2);
      dg.add(floor);
      // the machines: racks lit machine blue along both walls just inside the door, their lights in rows (the same blue as the
      // lit window); the floor picks the blue up, and it spills a little out onto the stones
      {
        const R = WD_.racks;
        const rackMat = fill('factory', { ink: '#0C1124', ink2: '#26408F', bokashi: { axis: 'y', from: 0.1, to: R.h, pow: 1.2 }, grain: 0.15, seed: 155 });
        const ledMat = fill('factory', { ink: '#8FD6FF', grain: 0, seed: 156 });
        this.machineLight.push(rackMat, ledMat);
        const lr = rng(157);
        for (const sx of [x0 + 0.02, x1 - 0.02]) {
          const inward = sx < DOOR.x ? 1 : -1;
          const racks: THREE.Shape[] = [];
          const leds: THREE.Shape[] = [];
          // drawn in a plane (u along the wall into the room, v up), then turned to lie on the wall
          for (let i = 0; i < R.n; i++) {
            const u0 = R.from + i * (R.w + R.gap);
            racks.push(new THREE.Shape(rect(R.w, R.h, u0 + R.w / 2, R.h / 2)));
            for (let row = 0; row < R.rows; row++) {
              for (let col = 0; col < 3; col++) {
                if (lr() < 0.3) continue;
                leds.push(new THREE.Shape(rect(R.led, R.led * 0.7, u0 + (R.w * (col + 0.5)) / 3, 0.2 + ((R.h - 0.3) * row) / R.rows)));
              }
            }
          }
          const g = new THREE.Group();
          const rm = new THREE.Mesh(new THREE.ShapeGeometry(racks, 1), rackMat);
          const lm = new THREE.Mesh(new THREE.ShapeGeometry(leds, 1), ledMat);
          lm.position.z = 0.012;
          g.add(rm, lm);
          // u runs to -z (into the room); the shapes' front faces the room
          g.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
          g.position.set(sx, 0, inward > 0 ? z : z - 0);
          if (inward < 0) g.scale.x = -1;
          rm.material.side = THREE.DoubleSide;
          (lm.material as THREE.Material).side = THREE.DoubleSide;
          dg.add(g);
        }
        // the blue on the floor inside, and spilling out over the sill
        const spillS = WD_.spill;
        const spillMat = reg('factory', shaderMat(SPILL_FRAG, { uCol: { value: disp(WD.cherenkov) }, uA: { value: spillS.amt }, uR: { value: new THREE.Vector2(spillS.rx, spillS.rz) } }, { transparent: true }));
        this.machineLight.push(spillMat);
        const spillM = new THREE.Mesh(new THREE.PlaneGeometry(spillS.rx * 2, spillS.rz * 2), spillMat);
        spillM.rotation.x = -Math.PI / 2;
        spillM.position.set(DOOR.x, 0.02, z + spillS.at);
        spillM.renderOrder = 1;
        dg.add(spillM);
      }
      // the fog: thin sheets of ink across the back of the room, so whoever goes in darkens to nothing before they reach the
      // back wall (and whoever comes out lightens); the racks by the door stand in front of it
      const fogMat = fill('factory', { ink: WD_.fog.ink, grain: 0, density: 1.6, alpha: WD_.fog.amt, seed: 153 });
      for (let i = 0; i < WD_.fog.n; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), fogMat);
        f.position.set(DOOR.x, DOOR.h / 2, z - WD_.fog.from - (i * (DOOR.depth - WD_.fog.from - 0.12)) / WD_.fog.n);
        f.renderOrder = 2;
        dg.add(f);
      }
      // the stone frame: two jambs and a lintel, standing a little proud of the wall
      const jamb = (x: number, y: number, w: number, h: number) => {
        const pts = rect(w, h, x, y);
        const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 1), stone);
        m.position.z = z + 0.05;
        dg.add(m);
        const kl = keyLine(pts, { width: 0.05, pressure: 0.2, taper: [0, 0], closed: true, smooth: false, material: facKey, seed: 80 + Math.round(x * 10) });
        kl.position.z = z + 0.055;
        dg.add(kl);
      };
      jamb(x0 - WD_.jamb / 2, DOOR.h / 2, WD_.jamb, DOOR.h);
      jamb(x1 + WD_.jamb / 2, DOOR.h / 2, WD_.jamb, DOOR.h);
      jamb(DOOR.x, DOOR.h + WD_.lintel / 2, DOOR.w + WD_.jamb * 2 + 0.1, WD_.lintel);
      // the leaf, run back to the right along its rail: planks, a diagonal brace, a hand-pull
      const L = WD_.leaf;
      const lx0 = x1 + WD_.jamb + 0.01;
      const lw = DOOR.w;
      const lh = DOOR.h + 0.02;
      const ly0 = L.lift;
      const leafPts = [V(lx0, ly0), V(lx0 + lw, ly0), V(lx0 + lw, lh), V(lx0, lh)];
      const leafMat = fill('factory', { ink: L.ink, ink2: L.ink2, bokashi: { axis: 'y', from: ly0, to: lh }, grain: 0.6, grainAngle: Math.PI / 2, grainScale: 3, pattern: 'rows', patternScale: L.planks / lw, patternWidth: 0.05, patternAmt: 0.55, patternInk: '#3C352B', seed: 154 });
      const leaf = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(leafPts), 1), leafMat);
      leaf.position.z = z + 0.07;
      dg.add(leaf);
      const lineAt = (pts: THREE.Vector2[], width: number, seed: number, closed = false) => {
        const kl = keyLine(pts, { width, pressure: 0.2, taper: [0, 0], closed, smooth: false, material: facKey, seed });
        kl.position.z = z + 0.075;
        dg.add(kl);
      };
      lineAt(leafPts, 0.06, 90, true);
      // ledges and a brace
      lineAt([V(lx0, ly0 + 0.2), V(lx0 + lw, ly0 + 0.2)], 0.05, 91);
      lineAt([V(lx0, lh - 0.22), V(lx0 + lw, lh - 0.22)], 0.05, 92);
      lineAt([V(lx0, ly0 + 0.2), V(lx0 + lw, lh - 0.22)], 0.05, 93);
      // the rail above the door and the leaf
      const rail = [V(x0 - 0.3, DOOR.h + WD_.lintel + 0.02), V(lx0 + lw + 0.1, DOOR.h + WD_.lintel + 0.02)];
      const railK = keyLine(rail, { width: L.rail, pressure: 0.12, taper: [0, 0], smooth: false, material: facKey, seed: 94 });
      railK.position.z = z + 0.08;
      dg.add(railK);
      // the works' safety board on the wall over the leaf, enamel on a sumi border (words: copy.ts A_V1.board)
      {
        const B = WD_.board;
        const cv = document.createElement('canvas');
        cv.width = Math.round(B.w * B.ppu);
        cv.height = Math.round(B.h * B.ppu);
        const c = cv.getContext('2d')!;
        const W = cv.width;
        const H = cv.height;
        c.fillStyle = B.enamel;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = B.ink;
        c.lineWidth = H * 0.035;
        c.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
        const r1 = fitText(c, A_V1.board.top, { x: W * 0.06, y: H * 0.11, w: W * 0.88, h: H * 0.47 }, { id: 'world/view/board-top', family: 'Inter Tight', weight: 800, maxSize: H * 0.26, minSize: 8, upper: true, align: 'center', valign: 'middle', maxLines: 2, tracking: 0.02, padding: 1 });
        c.fillStyle = B.ink;
        drawFitted(c, r1);
        const r2 = fitText(c, A_V1.board.count, { x: W * 0.06, y: H * 0.56, w: W * 0.88, h: H * 0.36 }, { id: 'world/view/board-count', family: 'Inter Tight', weight: 800, maxSize: H * 0.34, minSize: 8, align: 'center', valign: 'middle', maxLines: 1, padding: 1 });
        c.fillStyle = WD.vermilion;
        drawFitted(c, r2);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = 8;
        const bm = reg('factory', shaderMat(BOARD_FRAG, { uTex: { value: tex } }));
        const board = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), bm);
        board.position.set(B.x, B.y, z + 0.05);
        dg.add(board);
        const kl = keyLine(rect(B.w, B.h, B.x, B.y), { width: 0.04, pressure: 0.2, taper: [0, 0], closed: true, smooth: false, material: facKey, seed: 95 });
        kl.position.z = z + 0.055;
        dg.add(kl);
      }
      this.group.add(dg);
    }
    // the window that glows (v2): a machine-blue pane over window 3 of the first hall
    this.glowMat = fill('factory', { ink: WD.cherenkov, ink2: '#BFD3FF', bokashi: { axis: 'y', from: -0.45, to: 0.45 }, grain: 0.1, alpha: 0, seed: 65 });
    this.machineLight.push(this.glowMat);
    this.glowWin = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.9), this.glowMat);
    this.glowWin.position.copy(ANCHOR.window);
    this.glowWin.position.z += 0.01;
    this.group.add(this.glowWin);
    // its room and glazing (seen only when it's lit: dark racks and bars on a dark pane): racks of machines with their
    // lights, then the bars and the frame in the factory's key; and the machine blue it spills on the wall round it
    {
      const R = HW.racks;
      const rackMat = fill('factory', { ink: '#0C1124', ink2: '#1C2A55', bokashi: { axis: 'y', from: -0.4, to: 0.3 }, grain: 0.15, alpha: 0, seed: 66 });
      const ledMat = fill('factory', { ink: '#8FD6FF', grain: 0, alpha: 0, seed: 67 });
      this.machineLight.push(rackMat, ledMat);
      this.glowParts.push(rackMat, ledMat);
      const racks: THREE.Shape[] = [];
      const leds: THREE.Shape[] = [];
      const lr = rng(68);
      for (let i = 0; i < R.n; i++) {
        const cx = (i - (R.n - 1) / 2) * 0.14;
        const top = 0.12 - (i % 2) * 0.05;
        racks.push(new THREE.Shape([new THREE.Vector2(cx - R.w / 2, -0.45), new THREE.Vector2(cx + R.w / 2, -0.45), new THREE.Vector2(cx + R.w / 2, top), new THREE.Vector2(cx - R.w / 2, top)]));
        for (let j = 0; j < R.lights; j++) {
          const y = top - 0.06 - j * ((top + 0.4) / R.lights);
          for (const dx of [-0.025, 0.025]) if (lr() > 0.3) leds.push(new THREE.Shape(rect(R.led, R.led * 0.7, cx + dx, y)));
        }
      }
      const room = new THREE.Group();
      const rm = new THREE.Mesh(new THREE.ShapeGeometry(racks, 1), rackMat);
      rm.position.z = 0.012;
      rm.renderOrder = 2;
      const lm = new THREE.Mesh(new THREE.ShapeGeometry(leds, 1), ledMat);
      lm.position.z = 0.024;
      lm.renderOrder = 3;
      room.add(rm, lm);
      // the bars (key lines; the frame is the window's own edge)
      const B = HW.bars;
      const bar = (a: THREE.Vector2, b: THREE.Vector2, seed: number) => keyLine([a, b], { width: B.width, pressure: 0.2, taper: [0, 0], material: facKey, seed });
      for (let i = 1; i < B.cols; i++) room.add(bar(new THREE.Vector2(-0.225 + (0.45 * i) / B.cols, -0.45), new THREE.Vector2(-0.225 + (0.45 * i) / B.cols, 0.45), 70 + i));
      for (let j = 1; j < B.rows; j++) room.add(bar(new THREE.Vector2(-0.225, -0.45 + (0.9 * j) / B.rows), new THREE.Vector2(0.225, -0.45 + (0.9 * j) / B.rows), 74 + j));
      room.add(keyLine(rect(0.45, 0.9), { width: B.width * 1.3, pressure: 0.2, taper: [0, 0], closed: true, smooth: false, material: facKey, seed: 79 }));
      room.position.copy(this.glowWin.position);
      room.position.z += 0.002;
      this.glowRoom = room;
      this.group.add(room);
      // the spill: a bokashi of machine blue printed on the wall, wiped off to nothing, most of it below the sill
      const S = HW.spill;
      this.spillMat = reg('factory', shaderMat(SPILL_FRAG, { uCol: { value: disp(WD.cherenkov) }, uA: { value: 0 }, uR: { value: new THREE.Vector2(S.rx, S.ry) } }, { transparent: true }));
      this.machineLight.push(this.spillMat);
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(S.rx * 2, S.ry * 2), this.spillMat);
      spill.position.copy(ANCHOR.window).add(new THREE.Vector3(0, -S.drop, 0.006));
      spill.renderOrder = 1;
      this.spill = spill;
      this.group.add(spill);
    }
    // chimneys (WORKS_PRINT: brick courses, a finer block that fades to the stone's tone at a distance)
    const WC = WORKS_PRINT.courses;
    const chimneyWall = WORKS_PRINT.on ? fill('factory', { ink: PIGMENT.stone, ink2: '#8E8371', bokashi: { axis: 'y', from: 0, to: 6 }, grain: 0.4, seed: 60, pattern: 'lines', patternScale: WC.rows, patternWidth: WC.width, patternAmt: WC.amt, patternInk: HW.boards.ink }) : wall;
    const chimneys: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      const cx = FACTORY.x - 1 + k * 3.4;
      const ch = 9 + k * 1.6;
      const pts = [V(-0.45, 0), V(0.45, 0), V(0.3, ch), V(-0.3, ch)];
      const c = printShape(pts, { fill: false, key: { width: 0.14, pressure: 0.2, taper: [0, 0], material: facKey, seed: 20 + k } });
      c.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 1), chimneyWall));
      // a vermilion band near the top
      const band = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([V(-0.33, ch - 1.4), V(0.33, ch - 1.4), V(0.31, ch - 0.9), V(-0.31, ch - 0.9)]), 1), fill('factory', { ink: WD.vermilion, grain: 0.3, seed: 63 + k }));
      band.position.z = 0.01;
      c.add(band);
      c.position.set(cx, 0, FACTORY.z - 3.5);
      this.group.add(c);
      chimneys.push(new THREE.Vector3(cx, ch, FACTORY.z - 3.5));
    }
    // smoke: one long wavy band streaming off each chimney, widening and fading (pale, keyed)
    const smokeKey = keyMat('factory', { rough: 0.3, voids: 0.2 });
    chimneys.forEach((ch, ci) => {
      const len = 16 + ci * 3;
      const top: THREE.Vector2[] = [];
      const bot: THREE.Vector2[] = [];
      const N = 40;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = u * len;
        const y = u * 3.2 + Math.sin(u * Math.PI * 2.2 + ci) * 0.7 * u;
        // (sweep 10: the band ended at full width in a ruler-cut edge; it thins to a rounded wisp over its last SMOKE_TAIL)
        const tail = u < 1 - SMOKE_TAIL ? 1 : Math.max(0.02, Math.cos(((u - (1 - SMOKE_TAIL)) / SMOKE_TAIL) * Math.PI * 0.5) ** 0.85);
        const hw = (0.35 + u * 1.3) * tail;
        top.push(new THREE.Vector2(x, y + hw));
        bot.push(new THREE.Vector2(x, y - hw * 0.8));
      }
      const pts = [...bot, ...top.reverse()];
      const m = fill('factory', { ink: '#DCD5C6', ink2: WD.washi, bokashi: { axis: 'x', from: len * 0.95, to: len * 0.15, wobble: 0.8 }, grain: 0.2, emboss: 0.6, embossScale: 1.2, seed: 70 + ci });
      const sg = new THREE.Group();
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 8), m);
      sg.add(fm);
      sg.add(keyLine(top.slice().reverse().slice(0, Math.round(N * 0.7)).map((p) => new THREE.Vector3(p.x, p.y, 0.01)), { width: 0.12, taper: [0.05, 0.6], pressure: 0.3, material: smokeKey, seed: 80 + ci }));
      sg.add(keyLine(bot.slice(0, Math.round(N * 0.6)).map((p) => new THREE.Vector3(p.x, p.y, 0.01)), { width: 0.1, taper: [0.05, 0.7], pressure: 0.3, material: smokeKey, seed: 90 + ci }));
      sg.position.set(ch.x, ch.y + 0.1, ch.z - 0.3);
      this.group.add(sg);
      this.smoke.push({ mesh: sg, mats: [m], chimney: ch, phase: ci * 0.37 });
    });
    // the reactor: a clumsy, over-thick dome and its stack (v2: "inelegance")
    this.reactor = new THREE.Group();
    {
      const dome: THREE.Vector2[] = [V(-5, 0), V(5, 0)];
      for (let i = 0; i <= 24; i++) dome.push(V(5 * Math.cos((i / 24) * Math.PI), 4 + 5 * Math.sin((i / 24) * Math.PI) * 0.8));
      const d = printShape(dome, { fill: false, key: { width: 0.22, pressure: 0.5, taper: [0, 0], material: facKey, seed: 31 } });
      d.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(dome), 4), fill('factory', { ink: '#C9BFAE', ink2: '#9C9282', bokashi: { axis: 'x', from: 5, to: -5 }, grain: 0.4, seed: 64 })));
      this.reactor.add(d);
      // clumsy (v2 E, "sees inelegance"; sweep 7, it was only a shaky, over-thick outline): the dome shows how it was
      // built: mismatched patch plates riveted over it, a bundle of pipes out of its side, scaffold up its flank. They
      // print as the AI looks (`clumsy`), so the inelegance is in things a cutter would cut, not in a shaking line
      const C = CLUMSY;
      const cg = new THREE.Group();
      const ck = keyMat('factory', { rough: 0.3, seed: 90 });
      const cr = rng(91);
      const plates: THREE.Shape[][] = [[], [], []];
      const rivets: THREE.Shape[] = [];
      const domeY = (x: number) => 4 + 4 * Math.sqrt(Math.max(0, 1 - (x / 5) * (x / 5)));
      for (const [px, py, w, h] of C.plates) {
        const a = (cr() - 0.5) * C.tilt;
        const ca = Math.cos(a), sa = Math.sin(a);
        const pts = [V(-w / 2, -h / 2), V(w / 2, -h / 2), V(w / 2, h / 2), V(-w / 2, h / 2)].map((q) => V(px + q.x * ca - q.y * sa, py + q.x * sa + q.y * ca));
        // keep each plate inside the dome's outline (a patch hangs on the wall, never off its edge)
        const inside = pts.map((q) => V(Math.max(-4.85, Math.min(4.85, q.x)), Math.max(0.15, Math.min(domeY(q.x) - 0.15, q.y))));
        plates[Math.floor(cr() * 3)].push(new THREE.Shape(inside));
        cg.add(keyLine(inside.map((q) => new THREE.Vector3(q.x, q.y, 0.03)), { width: C.plateLine, pressure: 0.3, taper: [0, 0], closed: true, smooth: false, material: ck, seed: 92 + px }));
        for (let i = 0; i < 4; i++) {
          const q0 = inside[i];
          const q1 = inside[(i + 1) % 4];
          const n = Math.max(2, Math.round(q0.distanceTo(q1) / C.rivetStep));
          for (let j = 0; j < n; j++) {
            const u = (j + 0.5) / n;
            const q = q0.clone().lerp(q1, u);
            const c = q.clone().add(V(px, py).sub(q).normalize().multiplyScalar(0.12));
            rivets.push(new THREE.Shape(circle(C.rivet, 8, c.x, c.y)));
          }
        }
      }
      C.plateInk.forEach((ink, i) => {
        const m = fill('factory', { ink, ink2: '#8F8574', bokashi: { axis: 'y', from: 0, to: 8 }, grain: 0.5, alpha: 0, seed: 93 + i });
        this.clumsyFills.push(m);
        const pm = new THREE.Mesh(new THREE.ShapeGeometry(plates[i], 1), m);
        pm.position.z = 0.02;
        cg.add(pm);
      });
      const rm = fill('factory', { ink: '#4A443C', grain: 0.2, alpha: 0, seed: 96 });
      this.clumsyFills.push(rm);
      const rv = new THREE.Mesh(new THREE.ShapeGeometry(rivets, 1), rm);
      rv.position.z = 0.035;
      cg.add(rv);
      // the pipes: a bundle out of the dome's wall (a bolted wall flange each), along it, then down its face into the
      // ground (a floor flange each), bolted at the joints
      const pipeM = fill('factory', { ink: '#7E8A8C', ink2: '#B4BDBB', bokashi: { axis: 'y', from: 0, to: 4.6 }, grain: 0.3, alpha: 0, seed: 97 });
      this.clumsyFills.push(pipeM);
      const flangeM = fill('factory', { ink: C.flange.ink, grain: 0.3, alpha: 0, seed: 100 });
      this.clumsyFills.push(flangeM);
      const flanges: THREE.Shape[] = [];
      const box = (xa: number, ya: number, xb: number, yb: number) => [V(xa, ya), V(xb, ya), V(xb, yb), V(xa, yb)];
      C.pipes.forEach(([y, r], i) => {
        const x0 = C.pipeFrom;
        const x1 = C.pipeTo + C.pipeStep * i;
        // one L: along the wall, then down (outer corner square, as a pipe fitter's elbow is cut in a block)
        const pts = [V(x0, y - r), V(x1 - r, y - r), V(x1 - r, 0), V(x1 + r, 0), V(x1 + r, y + r), V(x0, y + r)];
        const pm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 1), pipeM);
        pm.position.z = 0.05 + i * 0.002;
        cg.add(pm);
        cg.add(keyLine(pts.map((q) => new THREE.Vector3(q.x, q.y, 0.052 + i * 0.002)), { width: C.plateLine, pressure: 0.3, taper: [0, 0], closed: true, smooth: false, material: ck, seed: 98 + i }));
        for (let fx = x0 + 1.1; fx < x1 - 0.5; fx += 1.9) cg.add(keyLine([new THREE.Vector3(fx, y - r * 1.5, 0.06), new THREE.Vector3(fx, y + r * 1.5, 0.06)], { width: C.plateLine * 2.2, pressure: 0.2, taper: [0, 0], material: ck, seed: 99 + fx }));
        // where it leaves the wall and where it enters the ground
        const fw = C.flange.w / 2;
        const fh = r * C.flange.k;
        for (const b of [box(x0 - fw, y - fh, x0 + fw, y + fh), box(x1 - fh, 0, x1 + fh, C.flange.w)]) {
          flanges.push(new THREE.Shape(b));
          cg.add(keyLine(b.map((q) => new THREE.Vector3(q.x, q.y, 0.066)), { width: C.plateLine, pressure: 0.3, taper: [0, 0], closed: true, smooth: false, material: ck, seed: 120 + i }));
        }
      });
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(flanges, 1), flangeM);
      fm.position.z = 0.064;
      cg.add(fm);
      // the scaffold up its right flank: poles, ledgers and a brace, lashed (key lines only)
      const S = C.scaffold;
      const sl = (pts: [number, number][], seed: number) => cg.add(keyLine(pts.map(([x, y]) => new THREE.Vector3(x, y, 0.07)), { width: C.plateLine * 1.4, pressure: 0.35, taper: [0, 0], material: ck, seed }));
      S.poles.forEach((x, i) => sl([[x, 0], [x + S.lean * S.top, S.top]], 110 + i));
      S.ledgers.forEach((y, i) => sl([[S.poles[0] + S.lean * y - 0.15, y], [S.poles[S.poles.length - 1] + S.lean * y + 0.15, y]], 115 + i));
      sl([[S.poles[0], 0.2], [S.poles[S.poles.length - 1] + S.lean * S.ledgers[1], S.ledgers[1]]], 119);
      this.clumsyKey = ck;
      this.clumsyGroup = cg;
      d.add(cg);
      this.reactor.position.set(FACTORY.x + 16, 0, FACTORY.z - 6);
      this.group.add(this.reactor);
    }
    // fusion plants on the near hills: squat tokamaks (a torus on a plinth), each seated on the ridge, with a
    // machine-blue ring in its bore
    const NEAR_HILL = { seed: 4.1, amp: 24, base: -3, x0: -110 - 130, x1: -110 + 130, z: -175 };
    const FAR_HILL = { seed: 1.3, amp: 36, base: -5, x0: -100 - 190, x1: -100 + 190, z: -250 };
    const ridgeAt = (x: number, h = NEAR_HILL) => {
      const r = h.base + h.amp * (0.55 + 0.3 * Math.sin(x * 0.018 + h.seed) + 0.18 * Math.sin(x * 0.047 + h.seed * 2.1) + 0.07 * Math.sin(x * 0.13 + h.seed * 3.7));
      const sm = (a: number, b: number, v: number) => {
        const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
        return u * u * (3 - 2 * u);
      };
      const tap = sm(h.x1, h.x1 - h.amp * 2.2, x) * sm(h.x0, h.x0 + h.amp * 1.5, x);
      return -6 + (r + 6) * Math.sqrt(tap);
    };
    // the tokamaks (`TOKAMAK`, `buildTokamak`): the ring's steel lit from above, its lower front in shade, the coils,
    // the bore and the ports in machine blue (machine light: the heat never bleaches it), the hall's stone
    const tmats = {
      body: fill('factory', { ink: '#9EA8B3', ink2: '#D8DDE0', bokashi: { axis: 'y', from: TOKAMAK.cy + 2.6, to: TOKAMAK.cy - 0.6, wobble: 0.3 }, grain: 0.25, seed: 82 }),
      shade: fill('factory', { ink: '#56616F', ink2: '#7C8794', bokashi: { axis: 'y', from: TOKAMAK.cy - 0.2, to: TOKAMAK.cy - 2.6, wobble: 0.3 }, grain: 0.3, seed: 85 }),
      // the coils print with the key (on the night and black prints they stay as lines on the silhouette)
      coil: keyMat('factory', { ink: '#3B4451', rough: 0.2, voids: 0.12 }),
      bore: fill('factory', { ink: '#1E2846', ink2: '#9CC0FF', bokashi: { axis: 'y', from: TOKAMAK.cy - 0.5, to: TOKAMAK.cy + 0.45 }, grain: 0.1, seed: 84 }),
      port: fill('factory', { ink: WD.cherenkov, ink2: '#BFD6FF', bokashi: { axis: 'y', from: 0, to: 4 }, grain: 0.05, seed: 86 }),
      column: fill('factory', { ink: '#3C4552', ink2: '#7D8896', bokashi: { axis: 'x', from: -0.5, to: 0.5 }, grain: 0.3, seed: 87 }),
      drum: fill('factory', { ink: '#7E8894', ink2: '#AEB6BE', bokashi: { axis: 'x', from: -2.7, to: 2.7 }, grain: 0.35, seed: 88 }),
      hall: fill('factory', { ink: '#B3AA98', ink2: '#8E8473', bokashi: { axis: 'x', from: 4.6, to: -4.6 }, grain: 0.4, seed: 83 }),
      window: fill('factory', { ink: '#3A3530', grain: 0.3, seed: 89 }),
      door: fill('factory', { ink: WD.vermilion, grain: 0.35, seed: 90 }),
      key: facKey,
      shine: colourLine('factory', { ink: '#EEF0EC', rough: 0.35, voids: 0.35 }),
      cap: fill('factory', { ink: '#A7B0BB', ink2: '#D5DADF', bokashi: { axis: 'x', from: -0.5, to: 0.5 }, grain: 0.2, seed: 91 }),
      heat: keyMat('factory', { ink: WD.vermilion, rough: 0.35, voids: 0.3 }),
    };
    this.machineLight.push(tmats.bore, tmats.port);
    this.heatMat = tmats.heat;
    // [x, which hill, scale]: two on the near hill's flank, two up the far mountain behind the factory
    ([
      [-66, NEAR_HILL, 2.0],
      [-46, NEAR_HILL, 1.7],
      [-38, FAR_HILL, 2.6],
      [6, FAR_HILL, 2.3],
    ] as const).forEach(([x, hill, sc], k) => {
      const t = buildTokamak(tmats, 40 + k * 11);
      const fg = t.group;
      fg.position.set(x, ridgeAt(x, hill) - 1.4 * sc, hill.z + 1);
      fg.scale.setScalar(sc);
      this.group.add(fg);
      this.fusions.push(fg);
      this.heatLines.push(...t.heat.map((mesh, i) => ({ mesh, phase: k * 1.3 + i * 0.7 })));
    });

    // ── poles (real 3D: tapered cylinders with crossarms and insulators, outlined)
    const wood = fill('poles', { ink: '#7A5A3A', ink2: '#4A3424', bokashi: { axis: 'x', from: 0.1, to: -0.12 }, grain: 0.8, grainScale: 6, grainAngle: Math.PI / 2, seed: 100 });
    const glassIns = fill('poles', { ink: '#8FB3A6', ink2: '#4F7A6C', bokashi: { axis: 'x', from: 0.04, to: -0.04 }, grain: 0, seed: 101 });
    for (const [P, H, s, dir] of [
      [POLE_A, POLE_A_H, POLE_S[0], 1],
      [POLE_B, POLE_B_H, POLE_S[1], -1],
    ] as const) {
      const pg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s * 0.8, 0.14 * s * 0.8, H, 20, 1), wood);
      pole.position.y = H / 2;
      hull(pole, { width: 2.6, pressure: 0.3 });
      pg.add(pole);
      // brackets toward the line (parallel to the picture plane), an insulator at each end, and a pin on top:
      // three wires at three heights, so they read as three clean lines across the sky (INSULATORS)
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.06 * s, 0.16 * s, 12), glassIns);
      top.position.set(0, H + 0.08 * s, 0);
      hull(top, { width: 1.8, pressure: 0.2 });
      pg.add(top);
      for (const [dy, aw] of ARMS) {
        const ay = H - dy;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(aw * s, 0.075 * s, 0.075 * s), wood);
        arm.position.set((dir * aw * s) / 2 - dir * 0.08, ay, 0);
        hull(arm, { width: 2.2, pressure: 0.3 });
        pg.add(arm);
        // a diagonal brace under the arm
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.035 * s, aw * s * 0.7, 0.035 * s), wood);
        brace.position.set(dir * aw * s * 0.32, ay - aw * s * 0.24, 0);
        brace.rotation.z = dir * 0.85;
        hull(brace, { width: 1.6, pressure: 0.3 });
        pg.add(brace);
        const iz = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.06 * s, 0.16 * s, 12), glassIns);
        iz.position.set(dir * (aw * s - 0.14), ay + 0.12 * s, 0);
        hull(iz, { width: 1.8, pressure: 0.2 });
        pg.add(iz);
      }
      pg.position.copy(P);
      this.group.add(pg);
    }
    // ── the wires: the catenaries between the insulators (WIRES); the birds sit on BIRD_WIRE
    const wireKey = keyMat('key', { rough: 0.15, voids: 0.15 });
    WIRES.forEach((pts, i) => {
      this.wireCurves.push(pts);
      const mid = pts[Math.floor(WIRE_N * 0.4)];
      const nrm = EYE.clone().sub(mid).normalize();
      const line = keyLine(pts, {
        width: 0.02,
        taper: [0, 0],
        pressure: 0.15,
        normal: nrm,
        smooth: false,
        material: wireKey,
        seed: 50 + i,
        profile: (u) => pts[Math.min(WIRE_N, Math.round(u * WIRE_N))].distanceTo(EYE) / 6.5,
      });
      this.group.add(line);
    });

    // ── the birds: swallows on wire 3 (the lower right one), facing both ways
    const bmats = {
      back: fill('birds', { ink: '#1E2A44', ink2: '#33466B', bokashi: { axis: 'y', from: 0.15, to: 0.03 }, grain: 0.2, grainScale: 30, seed: 110 }),
      throat: fill('birds', { ink: '#B5442C', grain: 0.1, seed: 111 }),
      belly: fill('birds', { ink: '#F3EBDA', ink2: '#E5C9A8', bokashi: { axis: 'y', from: 0.03, to: 0.09 }, grain: 0.1, seed: 112 }),
      key: keyMat('birds', { rough: 0.2, voids: 0.1 }),
      eye: fill('birds', { ink: '#0E0C0A', grain: 0, seed: 113 }),
      ink: fill('birds', { ink: WD.sumi, grain: 0.1, seed: 114 }),
      glint: fill('birds', { ink: '#F6F0E2', grain: 0, seed: 115 }),
    };
    for (let i = 0; i < BIRDS; i++) {
      const b = buildBird(i + 1, bmats);
      this.group.add(b.group);
      this.birds.push({ ...b, u: BIRD_U[i], facing: BIRD_FACE[i] });
      const notes: THREE.Group[] = [];
      for (let k = 0; k < 3; k++) {
        const n = buildNote(bmats.ink);
        this.group.add(n);
        notes.push(n);
      }
      this.notes.push(notes);
    }
    this.noteMat = bmats.ink as PrintMaterial;

    // ── the road folk: androids walking to the door, people walking out of it (wd-folk.ts)
    this.folk = new RoadFolk({
      fill: (m) => {
        reg('androids', m);
      },
      hull: (m) => {
        this.keyParts.keyPoles.push(m);
        this.keys.push(m);
        this.all.push(m);
      },
      machine: (m) => {
        this.machineLight.push(m);
      },
    });
    this.group.add(this.folk.group);

    // ── pines along the road and on the shore (the Tokaido's pines); cut down as the farms go (param field)
    const pineKey = keyMat('field', { rough: 0.3, voids: 0.2 });
    const pmats = {
      trunk: fill('field', { ink: '#6B4A30', ink2: '#3E2A1C', bokashi: { axis: 'x', from: 0.4, to: -0.4 }, grain: 0.7, grainScale: 2, grainAngle: Math.PI / 2, seed: 130 }),
      pad: fill('field', { ink: '#2F4A35', ink2: '#5F7F4A', bokashi: { axis: 'y', from: 8, to: 3 }, grain: 0.3, pattern: 'lines', patternInk: '#22382A', patternScale: 3.2, patternAngle: 0.25, patternAmt: 0.45, patternWidth: 0.16, seed: 131 }),
      key: pineKey,
    };
    const PINES: [number, number, number, number][] = [
      // [x, z, height, cut threshold of `field`]: a stand on the left, clear of the factory, the bay and the
      // sun's sightline (the sun close-up looks over x ≈ -20..2 at these depths)
      [-24, -34, 6.2, 0.55],
      [-30, -40, 5.4, 0.24],
      [-27, -46, 5.9, 0.42],
      [-38, -52, 6.6, 0.36],
      [-46, -60, 5.6, 0.32],
    ];
    PINES.forEach(([x, z, h, cut], k) => {
      const pm = buildPine(h, k + 3, pmats);
      pm.position.set(x, 0, z);
      this.group.add(pm);
      this.pines.push({ mesh: pm, cut });
    });
    // ── the estate (wd-estate): sheds on the plain, keeping off the road, the forecourt, the halls, the reactor, the pines and the shore
    {
      const K = ESTATE.keep;
      const hallBoxes = this.halls.map((h, k) => {
        const w = 7 + (k % 3);
        return { x0: h.position.x - K.hall, x1: h.position.x + w + K.hall, z0: h.position.z - 4.2, z1: h.position.z + 1.6 };
      });
      const free = (x: number, z: number) => {
        const P = ESTATE.pitch;
        const hx = P.x / 2;
        const hz = P.z / 2;
        // the road and the causeway
        for (let i = 0; i + 1 < ROAD_POINTS.length; i++) {
          const A = ROAD_POINTS[i];
          const B = ROAD_POINTS[i + 1];
          if (B[2] < 0.5) continue;
          const ax = B[0] - A[0];
          const az = B[1] - A[1];
          const u = Math.max(0, Math.min(1, ((x - A[0]) * ax + (z - A[1]) * az) / (ax * ax + az * az)));
          const dx = Math.max(0, Math.abs(x - (A[0] + ax * u)) - hx);
          const dz = Math.max(0, Math.abs(z - (A[1] + az * u)) - hz);
          if (Math.hypot(dx, dz) < (A[3] + (B[3] - A[3]) * u) / 2 + K.road) return false;
        }
        // the forecourt
        if (Math.abs(x - FORECOURT.x) < FORECOURT.hx + hx + 0.3 && Math.abs(z - FORECOURT.z) < FORECOURT.hz + hz + 0.3) return false;
        // the halls
        for (const b of hallBoxes) if (x + hx > b.x0 && x - hx < b.x1 && z + hz > b.z0 && z - hz < b.z1) return false;
        // the reactor
        if (Math.hypot(x - (FACTORY.x + 16), z - (FACTORY.z - 6)) < 11) return false;
        // the pines
        for (const [px, pz] of PINES) if (Math.hypot(x - px, z - pz) < K.pine + hx) return false;
        // the shore
        const shore = SHORE.x + SHORE.k * (z - SHORE.z) + Math.sin(z * 0.05) * 3;
        return x + hx < shore - K.shore;
      };
      const common = COMMON_UNIFORMS();
      this.estate = new Estate(common, COMMON_UNIFORMS(), COMMON_FRAG_HEAD, free);
      reg('factory', this.estate.material);
      reg('factory', this.estate.heatMaterial);
      this.group.add(this.estate.mesh, this.estate.heatMesh);
      // from above a flat hall would show it has no roof: each gets a body behind its front
      this.halls.forEach((h, k) => {
        const body = this.estate.solidHall(7 + (k % 3), 3.2 + (k % 2) * 0.8, 1.3, 4);
        h.add(body);
        this.hallBodies.push(body);
      });
    }
    // ── sailing boats on the bay (gone once the heat comes)
    const bmatsB = {
      hull: fill('sea', { ink: '#3A2A20', grain: 0.5, seed: 140 }),
      sail: fill('sea', { ink: '#F4EBD6', ink2: '#D9C9A8', bokashi: { axis: 'y', from: 1.5, to: 6.4 }, grain: 0.3, emboss: 0.4, embossScale: 0.8, seed: 141 }),
      key: keyMat('sea', { rough: 0.25 }),
    };
    for (const [x, z, sc] of [
      [34, -96, 1],
      [58, -140, 1.1],
      [26, -170, 1],
    ] as const) {
      const bt = buildBoat(bmatsB, x);
      bt.position.set(x, 0, z);
      bt.scale.setScalar(sc);
      this.group.add(bt);
      this.boats.push({ mesh: bt, x, z, phase: x * 0.1 });
    }
    // ── white crests along the shore: small Hokusai claws lying on the water
    const crestKey = colourLine('sea', { ink: '#F4EEDF', rough: 0.3, voids: 0.1, paper: '#F4EEDF' });
    for (let k = 0; k < 10; k++) {
      const zc = -44 - k * 14 - R() * 6;
      const xc = SHORE.x + SHORE.k * (zc - SHORE.z) + Math.sin(zc * 0.05) * 3 + 4 + R() * 9;
      const c2 = curl({ r: 1.4 + R() * 0.8, turns: 0.85, dir: 1, tight: 0.6 });
      const pts = c2.map((q) => new THREE.Vector3(q.x * 1.2, 0, -q.y * 2.6));
      const ln = keyLine(pts, { width: 0.32, taper: [0.1, 0.6], pressure: 0.3, normal: new THREE.Vector3(0, 1, 0), material: crestKey, seed: 500 + k });
      ln.position.set(xc, 0.03, zc);
      this.group.add(ln);
      this.crests.push({ mesh: ln, phase: R(), x: xc, z: zc });
    }
    // ── the foreground: tufts of grass along the bank we stand on
    const grassKey = colourLine('field', { ink: '#3B5A2C', rough: 0.25, voids: 0.12 });
    this.grassMat = grassKey;
    // the grass is rubbed on with the field's block on a zigzag pass (wd-print KEY_FRAG uRub; 0 = it grows from its roots)
    grassKey.uniforms.uRub.value = GRASS_RUB ? 1 : 0;
    // (near enough that in 16:9 only their tops rise past the frame's lower edge; in 9:16 they fringe the bottom)
    for (let k = 0; k < 30; k++) {
      const tf = buildTuft(1.0 + R() * 0.55, k, grassKey);
      tf.position.set(-4.6 + k * 0.36 + (R() - 0.5) * 0.25, 0, 7.6 + R() * 0.9);
      this.group.add(tf);
      this.tufts.push({ mesh: tf, phase: R() * 6 });
    }
    // ── the door shot's foreground grass (hidden unless `doorGrass` asks for it)
    DOOR_GRASS.sets.forEach((set, si) => {
      const g = new THREE.Group();
      const [dx, dz] = set.dir;
      g.position.set(DOOR_GRASS.from[0] + dx * set.d, 0, DOOR_GRASS.from[1] + dz * set.d);
      // its plane square to the camera's heading
      g.rotation.y = Math.atan2(-dx, -dz);
      set.tufts.forEach(([u, h], k) => {
        const tf = buildTuft(h, 300 + si * 40 + k, grassKey);
        tf.position.set(u, 0, k % 2 ? 0.02 : -0.02);
        g.add(tf);
        this.tufts.push({ mesh: tf, phase: k * 1.7 + si });
      });
      g.visible = false;
      this.group.add(g);
      this.doorGrass.push(g);
    });

    // ── steam off the sea: Hokusai billows, columns of round puffs each with a curl inside, rising, growing and
    // thinning away (one shared fill and key: the puffs dissolve by shrinking, as printed steam does)
    const steamFill = fillMaterial({ ink: '#F1ECE0', ink2: '#CFC7B6', bokashi: { axis: 'y', from: -1, to: 0.6 }, grain: 0.15, emboss: 0.5, embossScale: 1.4, seed: 600 });
    const steamKey = keyMaterial({ rough: 0.3, voids: 0.2, seed: 610 });
    this.blocks.sea.push(steamFill);
    this.all.push(steamFill, steamKey);
    this.keys.push(steamKey);
    this.keyParts.keyLand.push(steamKey);
    const disc = circle(1, 40);
    const discGeo = new THREE.ShapeGeometry(new THREE.Shape(disc), 4);
    // the puffs' cuts (STEAM_PUFFS): a few scalloped shapes, so a column is not one disc copied
    const cuts = STEAM_PUFFS.on
      ? STEAM_PUFFS.cuts.map((c, ci) => {
          const pts = steamPuff(1, c.ry, c.lobes, 640 + ci);
          return { pts, geo: new THREE.ShapeGeometry(new THREE.Shape(pts), 4), ...c };
        })
      : [];
    const puffKey = STEAM_PUFFS.on ? keyMaterial({ rough: 0.35, voids: STEAM_PUFFS.voids, seed: 611 }) : steamKey;
    if (STEAM_PUFFS.on) {
      this.all.push(puffKey);
      this.keys.push(puffKey);
      this.keyParts.keyLand.push(puffKey);
    }
    for (let k = 0; k < 10; k++) {
      // two rows across the bay: near and far, spread from the shore toward the right edge
      const z = -46 - Math.floor(k / 5) * 46 - R() * 10;
      const shoreX = SHORE.x + SHORE.k * (z - SHORE.z) + Math.sin(z * 0.05) * 3;
      const x = shoreX + 4 + (k % 5) * (8 + Math.floor(k / 5) * 9) + R() * 5;
      const col = new THREE.Group();
      const puffs: THREE.Group[] = [];
      for (let i = 0; i < 5; i++) {
        const pg = new THREE.Group();
        const dir = (k + i) % 2 ? 1 : -1;
        if (STEAM_PUFFS.on) {
          const c = cuts[(k * 3 + i * 2) % cuts.length];
          pg.add(new THREE.Mesh(c.geo, steamFill));
          pg.add(keyLine(c.pts.map((q) => new THREE.Vector3(q.x, q.y, 0.01)), { width: 0.062, taper: [0, 0], pressure: 0.45, closed: true, material: puffKey, seed: 620 + k * 5 + i }));
          const sp = curl({ r: c.curl, turns: c.turns, dir, start: dir > 0 ? -Math.PI * 0.75 : -Math.PI * 0.25, tight: 0.75, n: 30 });
          pg.add(keyLine(sp.map((q) => new THREE.Vector3(q.x + dir * c.off, q.y, 0.02)), { width: 0.062, taper: [0.05, 0.6], pressure: 0.3, material: steamKey, seed: 700 + k * 5 + i }));
          // the puff is mirrored on every other one
          pg.userData.flip = (k + i * 2) % 3 === 0 ? -1 : 1;
        } else {
          const fm = new THREE.Mesh(discGeo, steamFill);
          pg.add(fm);
          pg.add(keyLine(disc.map((q) => new THREE.Vector3(q.x, q.y, 0.01)), { width: 0.07, taper: [0, 0], pressure: 0.35, closed: true, material: steamKey, seed: 620 + k * 5 + i }));
          const sp = curl({ r: 0.62, turns: 1.15, dir, start: dir > 0 ? -Math.PI * 0.75 : -Math.PI * 0.25, tight: 0.75, n: 30 });
          pg.add(keyLine(sp.map((q) => new THREE.Vector3(q.x, q.y + 0.05, 0.02)), { width: 0.075, taper: [0.05, 0.6], pressure: 0.3, material: steamKey, seed: 700 + k * 5 + i }));
        }
        pg.position.z = -i * 0.05;
        col.add(pg);
        puffs.push(pg);
      }
      col.position.set(x, 0, z);
      col.userData.puffs = puffs;
      this.group.add(col);
      this.steams.push({ mesh: col, mats: [], x, z, phase: R() });
    }

    // ── PUSH_PRINT's cloud bar (made last, and with no draw from R(), so nothing built before it changes)
    {
      const b = PUSH_PRINT.bar;
      const pts = cloudBand(b.w, b.h, { seed: b.seed });
      const m = fill('clouds', { ink: '#F8F1E2', ink2: '#E9C3AE', bokashi: { axis: 'y', from: -b.h * 0.55, to: -b.h * 0.05, wobble: 0.5, pow: 0.8 }, grain: 0.15, emboss: 1, embossScale: 3 / b.h, seed: 46 });
      const km = keyMat('clouds', { rough: 0.25, voids: 0.2 });
      const s = printShape(pts, { fill: false, fillMaterial: m, key: { width: b.h * 0.05, pressure: 0.3, taper: [0, 0], material: km, seed: 6 } });
      this.pushBarMats = [m, km];
      s.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 12), m));
      s.position.set(b.x, b.y, b.z);
      s.visible = false;
      this.group.add(s);
      this.pushBar = s;
      // and the hills' second program, made last too (it shares each hill's uniforms, so passes, heat and ink reach it)
      for (const m of this.hills) {
        m.uniforms.uPushPrint = { value: 0 };
        const v = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: HILL_FRAG_PUSH, uniforms: m.uniforms, transparent: m.transparent, depthWrite: m.depthWrite, side: m.side, extensions: { derivatives: true } as never });
        this.hillsPush.push(v);
      }
    }
  }

  /** world position of bird i's head (after update) */
  birdHead(i: number) {
    return this.headW[Math.min(BIRDS - 1, Math.max(0, i))].clone();
  }
  /** world position of bird i's perch (after update) */
  birdFeet(i: number) {
    return this.feetW[Math.min(BIRDS - 1, Math.max(0, i))].clone();
  }
  /** the sun's centre (after update) */
  sunCenter() {
    return this.sunW.clone();
  }

  /** a point on wire `w` (0..3) at u (0..1) */
  wireAt(w: number, u: number) {
    return wirePoint(w, u);
  }

  /**
   * The intro's passes: each block 0..1 printed, with optional wetness. Colour blocks are rubbed on along the
   * baren's path (wd-print barenAt); key lines draw along their length; the poles' outlines fade in.
   * 'key' sets all four key parts (keyWire, keyPoles, keyBirds, keyLand).
   */
  passes(p: Partial<Record<PassBlock, number>>, wet: Partial<Record<PassBlock, number>> = {}, stroke: BarenStroke | null = null) {
    // the colour passes in progress are rubbed along this baren stroke (the intro), or the zigzag rows (null)
    setStroke(stroke);
    for (const k of Object.keys(p) as PassBlock[]) {
      const v = p[k] ?? 1;
      const wv = wet[k] ?? 0;
      if (k === 'key') {
        this.passes({ keyWire: v, keyPoles: v, keyBirds: v, keyLand: v }, {}, stroke);
        continue;
      }
      if (k === 'keyPoles') {
        for (const m of this.keyParts.keyPoles) setAlpha(m, v);
        continue;
      }
      if (k === 'keyWire' || k === 'keyBirds' || k === 'keyLand') {
        for (const m of this.keyParts[k]) setPass(m, v, wv);
        if (k === 'keyLand') for (const m of [this.sky, this.ground, ...this.hills, this.sunMat]) m.uniforms.uKeyPass.value = v;
        continue;
      }
      for (const m of this.blocks[k]) {
        if (this.keys.includes(m)) continue;
        setPass(m, v, wv);
      }
    }
  }

  update(p: ViewParams, t: number) {
    const ink = p.ink;
    // global uniforms
    for (const m of this.all) {
      if (m.uniforms.uTime) m.uniforms.uTime.value = t;
      if (m.uniforms.uInkOver) m.uniforms.uInkOver.value = ink;
      setHeat(m, this.machineLight.includes(m) ? 0 : p.heat);
      // the birds' colour blocks go under the black with inkBirds; their KEY lines (outline, feet) take the view's
      // ink like every other key line, so on View 7's black sheet a swallow printed back in colour still shows its
      // feet gripping the wire in the key's grey (sumi on the black sheet left it floating over the wire; sweep 7)
      const k = this.blocks.birds.includes(m) ? p.inkBirds : ink;
      if (m.uniforms.uOver && !(m.uniforms.uInkOver)) setOver(m, this.keys.includes(m) ? '#3A342C' : WD.ink, k);
    }
    // the foreground grass dries in the heat
    if (this.grassMat) {
      const dry = Math.min(1, p.heat * 1.25);
      this.grassMat.uniforms.uInk.value.copy(disp('#3B5A2C')).lerp(disp('#8C6B3C'), dry);
    }
    // sky + sun
    this.sky.uniforms.uDim.value = p.sunDim;
    this.sky.uniforms.uLowWipe.value = SKY_LOW.on ? (p.skyWipe ?? 0) * SKY_LOW.k : 0;
    this.sky.uniforms.uTopY.value = 118;
    const sx = -50 + p.sun * 14;
    const sy = 10 + p.sun * 74;
    this.sun.position.set(sx, sy, SKY_Z + 12);
    this.sunW.copy(this.sun.position);
    this.sunMat.uniforms.uDim.value = p.sunDim;
    // hills: machines
    for (const h of this.hills) h.uniforms.uMachines.value = p.machines;
    {
      const sh = TOKAMAK.shimmer;
      this.estate.update(p.estate ?? 0, p.estateLit ?? 0, ss((p.heat - sh.from) / (sh.to - sh.from)));
    }
    for (const b of this.hallBodies) b.visible = (p.estate ?? 0) > 0;
    // ground
    this.ground.uniforms.uField.value = p.field;
    AERIAL_U.value = AERIAL_PRINT.on ? (p.aerial ?? 0) : 0;
    this.ground.uniforms.uGlassAmt.value = p.glass;
    // clouds drift
    const cloudK = Math.max(0, Math.min(1, p.clouds ?? 1));
    for (const c of this.clouds) {
      c.mesh.position.x = c.x0 + t * c.speed * p.wind * 2;
      c.mesh.visible = cloudK > 0.01;
      c.mesh.scale.y = cloudK;
    }
    // PUSH_PRINT: the hills printed close, the cloud bar over the far flank (all off when pushPrint is 0)
    {
      const pp = PUSH_PRINT.on ? Math.max(0, Math.min(1, p.pushPrint ?? 0)) : 0;
      this.hillMeshes.forEach((mesh, i) => (mesh.material = pp > 0 ? this.hillsPush[i] : this.hills[i]));
      for (const h of this.hills) h.uniforms.uPushPrint.value = pp;
      if (this.pushBar) {
        // the bar keeps its own proportions (it scales only with the lens) and comes and goes by its ink alone
        const b = PUSH_PRINT.bar;
        const ink = PUSH_PRINT.on ? Math.max(0, Math.min(1, p.pushBar ?? pp)) : 0;
        this.pushBar.visible = ink * cloudK > 0.002;
        this.pushBar.position.x = b.x + t * b.speed * p.wind * 2;
        this.pushBar.scale.y = cloudK;
        for (const m of this.pushBarMats) setAlpha(m, ink);
      }
    }
    // factory halls rise with size
    this.halls.forEach((h, k) => {
      const need = k < 3 ? 0 : (k - 2) / 5;
      const s = ss((p.factory - 1 - need) * 3 + (k < 3 ? 10 : 0));
      const vis = k < 3 ? 1 : s;
      h.visible = vis > 0.002;
      h.scale.set(1, Math.max(0.002, vis), 1);
    });
    setAlpha(this.glowMat, p.windowGlow);
    this.glowWin.visible = p.windowGlow > 0.002;
    for (const m of this.glowParts) setAlpha(m, p.windowGlow);
    this.spillMat.uniforms.uA.value = p.windowGlow * HALL_WINDOW.spill.amt;
    this.spill.visible = p.windowGlow > 0.002;
    this.facKey.uniforms.uWide.value = 1 + p.clumsy * CLUMSY.wide;
    this.facKey.uniforms.uWobble.value = p.clumsy * CLUMSY.wobble;
    for (const m of this.clumsyFills) setAlpha(m, p.clumsy);
    this.clumsyKey.uniforms.uAlpha.value = p.clumsy;
    this.clumsyGroup.visible = p.clumsy > 0.002;
    this.reactor.visible = p.reactor > 0.002;
    this.reactor.scale.set(1, Math.max(0.002, ss(p.reactor)), 1);
    this.fusions.forEach((f, k) => {
      const s = ss(p.fusion * 4 - k);
      f.visible = s > 0.002;
      const base = (f.userData.base ??= f.scale.x) as number;
      f.scale.set(base, base * Math.max(0.002, s), base);
    });
    // the heat lines over the plants print as the heat climbs past TOKAMAK.shimmer.from, and drift a little
    {
      const sh = TOKAMAK.shimmer;
      const a = ss((p.heat - sh.from) / (sh.to - sh.from));
      if (this.heatMat) setAlpha(this.heatMat, a);
      for (const h of this.heatLines) {
        h.mesh.visible = a > 0.002;
        h.mesh.position.x = Math.sin(t * 0.7 + h.phase) * sh.sway;
      }
    }
    // smoke: the bands sway and breathe
    for (const sm of this.smoke) {
      sm.mesh.visible = p.smoke > 0.01;
      sm.mesh.scale.set(Math.max(0.01, p.smoke) * (1 + Math.sin(t * 0.4 + sm.phase * 6) * 0.05), Math.max(0.01, p.smoke), 1);
      sm.mesh.rotation.z = Math.sin(t * 0.3 + sm.phase * 4) * 0.03;
    }
    // pines are cut as the farms go; boats leave once the heat comes; crests drift; the grass sways
    for (const pn of this.pines) pn.mesh.visible = p.field > pn.cut;
    for (const b of this.boats) {
      b.mesh.visible = p.heat < 0.35 && p.steam < 0.2 && (p.boats ?? 1) > 0;
      b.mesh.position.set(b.x + Math.sin(t * 0.05 + b.phase) * 2, Math.sin(t * 1.1 + b.phase) * 0.12, b.z);
      b.mesh.rotation.z = Math.sin(t * 0.9 + b.phase) * 0.03;
    }
    for (const c of this.crests) {
      const u = (((t * 0.12 + c.phase) % 1) + 1) % 1;
      c.mesh.visible = p.steam < 0.5 && p.ink < 0.5;
      c.mesh.position.x = c.x - u * 2.5;
      c.mesh.scale.setScalar(0.6 + 0.4 * Math.sin(u * Math.PI));
    }
    for (const tf of this.tufts) tf.mesh.rotation.z = Math.sin(t * 1.3 + tf.phase) * 0.06 * (0.4 + p.wind);
    // steam
    // steam: in each column, five puffs rise one after another, growing, then shrink away at the top
    this.steams.forEach((sc, k) => {
      const on = ss((p.steam - (k / this.steams.length) * 0.6) * 4);
      sc.mesh.visible = on > 0.01;
      if (!sc.mesh.visible) return;
      const puffs = sc.mesh.userData.puffs as THREE.Group[];
      const H = 14 + (k % 3) * 4;
      puffs.forEach((pf, i) => {
        const u = (((t * 0.07 + sc.phase + i / puffs.length) % 1) + 1) % 1;
        const r = (1.4 + u * 3.4) * on * Math.min(1, u * 6) * (1 - ss((u - 0.72) / 0.28));
        pf.visible = r > 0.05;
        pf.position.set(Math.sin(u * 4 + sc.phase * 6 + t * 0.15) * 1.6 * u, u * H, -i * 0.05);
        pf.scale.set(r * ((pf.userData.flip as number | undefined) ?? 1), r * 0.86, 1);
      });
    });
    // birds
    const nb = Math.round(Math.max(0, Math.min(BIRDS, p.birds)) * 1000) / 1000;
    this.birds.forEach((b, i) => {
      const present = Math.min(1, Math.max(0, nb - i));
      const leave = ss(p.flyOff * BIRDS * 1.2 - (BIRDS - 1 - i) * 1.0);
      const vis = present > 0.01;
      b.group.visible = vis;
      const perch = this.wireAt(BIRD_WIRE, b.u);
      const seed = i * 13.7;
      // idle: a bob, a tail flick, a head turn
      const bob = Math.sin(t * 2.1 + seed) * 0.004;
      const sing = p.singing * (0.5 + 0.5 * Math.sin(t * 5.3 + seed * 2)) * (0.6 + 0.4 * Math.sin(t * 0.9 + seed));
      // arriving (land < 1): the later birds swoop in from the upper right, flare, and settle
      const arrive = i >= 2 ? ss(p.land * 1.7 - (i - 2) * 0.45) : 1;
      const fly = Math.max(leave, 1 - arrive);
      const pos = perch.clone();
      if (leave > 0) {
        pos.x += leave * leave * 9 * b.facing;
        pos.y += leave * leave * 5 + Math.sin(leave * 3) * 0.2;
        pos.z -= leave * 8;
      } else if (arrive < 1) {
        const q = 1 - arrive;
        pos.x += q * q * 7 + q * 0.6;
        pos.y += q * 2.6 - Math.sin(arrive * Math.PI) * 0.25;
        pos.z -= q * q * 4;
      }
      b.group.position.set(pos.x, pos.y + bob, pos.z);
      // arriving birds fly in facing their way of travel (left), then turn on the wire as they settle
      const face = arrive < 1 && b.facing > 0 ? 2 * ss((arrive - 0.8) / 0.2) - 1 : b.facing;
      b.group.scale.set((Math.abs(face) < 0.08 ? Math.sign(face || 1) * 0.08 : face) * BIRD_SCALE, BIRD_SCALE, BIRD_SCALE);
      b.group.rotation.z = -0.08 * b.facing + Math.sin(t * 0.7 + seed) * 0.03;
      b.head.rotation.z = 0.25 * sing + Math.sin(t * 0.5 + seed) * 0.08;
      b.lower.rotation.z = -0.55 * sing;
      b.tail[0].rotation.z = Math.sin(t * 3.7 + seed) * 0.06 * (1 - fly);
      b.wing.rotation.z = fly > 0 ? Math.sin(t * 28 + seed) * 0.9 * Math.min(1, fly * 4) : 0;
      b.wing.scale.y = fly > 0 ? 1 + Math.sin(t * 28 + seed) * 0.6 : 1;
      b.group.visible = vis && fly < 0.98;
      this.feetW[i].copy(perch);
      this.headW[i].set(pos.x + 0.09 * b.facing * BIRD_SCALE, pos.y + 0.15 * BIRD_SCALE, pos.z);
      // notes: three slots per bird, each emitted every 3·P seconds, rising and fading
      const P = 0.7 + (i % 3) * 0.17;
      this.notes[i].forEach((n, s) => {
        const ph = seed * 0.37 + s * P;
        const k = Math.floor((t - ph) / (3 * P));
        const t0 = ph + k * 3 * P;
        const age = t - t0;
        const on = p.singing > 0.3 && vis && fly < 0.2 && age < 1.6;
        n.visible = on;
        if (!on) return;
        const ux = (age / 1.6);
        n.position.set(this.headW[i].x + b.facing * (0.07 + ux * 0.14) * BIRD_SCALE + Math.sin(age * 4 + s) * 0.02, this.headW[i].y + (0.04 + ux * 0.26) * BIRD_SCALE, pos.z + 0.01);
        const sc = BIRD_SCALE * 0.55 * Math.min(1, age * 6) * (1 - ss((ux - 0.6) / 0.4));
        n.scale.setScalar(Math.max(0.001, sc));
        n.rotation.z = Math.sin(age * 3 + s) * 0.3;
      });
    });
    this.doorGrass.forEach((g, i) => {
      g.visible = p.doorGrass === i + 1;
    });
    // the road folk: pure functions of t (the column keeps walking; the people come out of the door and leave)
    this.folk.update({ androids: p.androids, humans: p.humans, sun: this.sun.position, sunDim: p.sunDim, ink: p.ink, shadowDir: p.shadowDir }, t);
    void this.noteMat;
  }
}

export { hexRGB };
